import csv
import io
from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func
from database import get_db
from stats import shift_month
import models, schemas
from auth import get_current_user
from recurring import get_synced_user

router = APIRouter(prefix="/expenses", tags=["expenses"])


def csv_safe(value) -> str:
    # stop excel from treating titles like =SUM(...) as formulas
    text = str(value)
    return "'" + text if text[:1] in ("=", "+", "-", "@", "\t", "\r") else text


def expense_query(db: Session, user: models.User, category: Optional[str] = None,
                  start_date: Optional[date] = None, end_date: Optional[date] = None):
    q = db.query(models.Expense).filter(models.Expense.owner_id == user.id)
    if category:
        q = q.filter(models.Expense.category == category)
    if start_date:
        q = q.filter(models.Expense.date >= start_date)
    if end_date:
        q = q.filter(models.Expense.date <= end_date)
    return q

@router.get("/", response_model=list[schemas.ExpenseOut])
def list_expenses(
    response: Response,
    category: Optional[str] = Query(None),
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_synced_user),
):
    q = expense_query(db, current_user, category, start_date, end_date)
    count, amount = q.with_entities(func.count(models.Expense.id), func.coalesce(func.sum(models.Expense.amount), 0)).one()
    response.headers["X-Total-Count"] = str(count)
    response.headers["X-Total-Amount"] = f"{amount:.2f}"
    return q.order_by(models.Expense.date.desc(), models.Expense.id.desc()).offset(offset).limit(limit).all()

@router.post("/", response_model=schemas.ExpenseOut, status_code=201)
def create_expense(expense_in: schemas.ExpenseCreate, db: Session = Depends(get_db),
                   current_user: models.User = Depends(get_current_user)):
    expense = models.Expense(**expense_in.model_dump(), owner_id=current_user.id)
    db.add(expense)
    db.commit()
    db.refresh(expense)
    return expense

@router.get("/dashboard", response_model=schemas.DashboardStats)
def dashboard(
    category: Optional[str] = Query(None),
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_synced_user),
):
    today = date.today()
    q = expense_query(db, current_user, category, start_date, end_date)
    amount = func.coalesce(func.sum(models.Expense.amount), 0)
    by_category = q.with_entities(models.Expense.category, amount, func.count(models.Expense.id))\
        .group_by(models.Expense.category).all()
    this_month = q.filter(models.Expense.date >= shift_month(today, 0), models.Expense.date < shift_month(today, 1))\
        .with_entities(amount).scalar()

    category_breakdown = sorted(
        (schemas.CategorySummary(category=c, total=round(float(t), 2), count=n) for c, t, n in by_category),
        key=lambda c: -c.total,
    )
    return schemas.DashboardStats(
        total_spent=round(sum(float(t) for _, t, _ in by_category), 2),
        total_this_month=round(float(this_month), 2),
        total_expenses=sum(n for _, _, n in by_category),
        category_breakdown=category_breakdown,
    )

@router.get("/export/csv")
def export_csv(
    category: Optional[str] = Query(None),
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_synced_user),
):
    expenses = expense_query(db, current_user, category, start_date, end_date)\
        .order_by(models.Expense.date.desc()).all()
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["ID", "Title", "Amount", "Category", "Date", "Notes"])
    for e in expenses:
        writer.writerow([e.id, csv_safe(e.title), e.amount, e.category, e.date, csv_safe(e.notes)])
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=expenses.csv"},
    )

@router.get("/{expense_id}", response_model=schemas.ExpenseOut)
def get_expense(expense_id: int, db: Session = Depends(get_db),
                current_user: models.User = Depends(get_current_user)):
    expense = db.query(models.Expense).filter(
        models.Expense.id == expense_id, models.Expense.owner_id == current_user.id
    ).first()
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")
    return expense

@router.put("/{expense_id}", response_model=schemas.ExpenseOut)
def update_expense(expense_id: int, updates: schemas.ExpenseUpdate,
                   db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    expense = db.query(models.Expense).filter(
        models.Expense.id == expense_id, models.Expense.owner_id == current_user.id
    ).first()
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")
    for field, value in updates.model_dump(exclude_none=True).items():
        setattr(expense, field, value)
    db.commit()
    db.refresh(expense)
    return expense

@router.delete("/{expense_id}", status_code=204)
def delete_expense(expense_id: int, db: Session = Depends(get_db),
                   current_user: models.User = Depends(get_current_user)):
    expense = db.query(models.Expense).filter(
        models.Expense.id == expense_id, models.Expense.owner_id == current_user.id
    ).first()
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")
    db.delete(expense)
    db.commit()
