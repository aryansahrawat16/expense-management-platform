"""Draws the synthetic receipt images and writes labels.json. Run once; the output is committed."""
from __future__ import annotations

import json
import random
from dataclasses import dataclass, field
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).parent
IMAGES = HERE / "images"
SEED = 7
N_RECEIPTS = 50
HOLDOUT_FRAC = 0.2

MONO_FONTS = ["Supplemental/Courier New.ttf", "Menlo.ttc", "Supplemental/Andale Mono.ttf", "Monaco.ttf"]
SANS_FONTS = ["Helvetica.ttc", "Supplemental/Arial.ttf", "Supplemental/Verdana.ttf", "Supplemental/Georgia.ttf"]
FONT_DIR = Path("/System/Library/Fonts")

# name, category, layout, item pool (name, low price, high price)
STORES = [
    ("Fresh Valley Grocers", "Food & Dining", "thermal",
     [("Bananas 1.2kg", 1.5, 3), ("2% Milk 4L", 5, 7), ("Sourdough Loaf", 4, 7), ("Eggs Large 12", 4, 6),
      ("Chicken Breast", 9, 18), ("Cheddar Block", 6, 10), ("Spinach", 3, 5), ("Pasta 900g", 2, 4),
      ("Tomato Sauce", 2, 4), ("Apples 3lb", 4, 7), ("Yogurt 650g", 4, 6), ("Rice 2kg", 5, 9)]),
    ("Bean There Cafe", "Food & Dining", "restaurant",
     [("Oat Latte", 5, 6.5), ("Americano", 3, 4), ("Blueberry Muffin", 3, 4.5), ("Breakfast Wrap", 7, 10),
      ("Croissant", 3, 4.5), ("Chai Tea", 4, 5.5)]),
    ("The Copper Pot Bistro", "Food & Dining", "restaurant",
     [("Steak Frites", 26, 34), ("Caesar Salad", 12, 16), ("Mushroom Risotto", 21, 26), ("Craft Lager", 7, 9),
      ("House Red 6oz", 10, 13), ("Creme Brulee", 9, 11), ("Fish Tacos", 17, 21)]),
    ("Northline Fuel", "Transportation", "gas", []),
    ("CityPark Parking", "Transportation", "thermal",
     [("Daily Max Parking", 14, 24), ("Hourly Parking 3h", 9, 13)]),
    ("Metro Cab Co.", "Transportation", "restaurant",
     [("Fare", 14, 38), ("Airport Surcharge", 5, 5)]),
    ("Circuit Hub Electronics", "Shopping", "thermal",
     [("USB-C Cable 2m", 15, 25), ("Wireless Mouse", 25, 45), ("HDMI Adapter", 19, 29), ("Phone Case", 20, 35),
      ("Power Bank 10000", 35, 55), ("Earbuds", 49, 89)]),
    ("Threadline Apparel", "Shopping", "thermal",
     [("Crew Neck Tee", 18, 28), ("Slim Jeans", 49, 79), ("Wool Socks 3pk", 14, 20), ("Hoodie", 45, 65),
      ("Rain Jacket", 89, 129)]),
    ("Bolt & Board Hardware", "Shopping", "thermal",
     [("Wood Screws 100pk", 6, 9), ("Paint Roller", 8, 12), ("LED Bulb 4pk", 12, 18), ("Duct Tape", 7, 10),
      ("Extension Cord", 15, 25), ("Picture Hooks", 4, 6)]),
    ("Starlight Cinemas", "Entertainment", "thermal",
     [("Adult Ticket", 14, 17), ("Large Popcorn", 9, 11), ("Fountain Drink", 5, 6.5), ("Candy", 4, 5.5)]),
    ("Pinfall Bowling Lanes", "Entertainment", "thermal",
     [("Lane Rental 1h", 35, 50), ("Shoe Rental", 4, 5), ("Pitcher Soda", 9, 12), ("Nachos", 11, 14)]),
    ("Lakeside Pharmacy", "Health & Medical", "thermal",
     [("Prescription Copay", 8, 25), ("Allergy Tablets", 14, 22), ("Bandages 30ct", 6, 9),
      ("Vitamin D 1000IU", 10, 15), ("Cough Syrup", 11, 16), ("Thermometer", 15, 25)]),
    ("Bright Smile Dental", "Health & Medical", "invoice",
     [("Cleaning and Scaling", 120, 180), ("Exam", 50, 75), ("Bitewing X-rays", 40, 60), ("Fluoride", 20, 30)]),
    ("Harbourview Property Management", "Housing", "bill", [("Monthly Rent", 1250, 1900)]),
    ("Northside Plumbing & Heating", "Housing", "invoice",
     [("Service Call", 95, 120), ("Labour 1.5h", 120, 160), ("Faucet Cartridge", 35, 60), ("Drain Clearing", 80, 140)]),
    ("Maple Mobile", "Utilities", "bill", [("Monthly Plan", 45, 85)]),
    ("Riverbend Hydro", "Utilities", "bill", [("Electricity", 60, 160)]),
    ("Seaside Inn & Suites", "Travel", "hotel", [("Room Rate", 139, 229)]),
    ("SkyLink Airways", "Travel", "thermal",
     [("Checked Bag Fee", 35, 35), ("Seat Selection", 25, 49), ("Onboard Snack Box", 9, 12)]),
    ("Westdale Campus Store", "Education", "thermal",
     [("Calculus Textbook", 120, 180), ("Lab Coat", 25, 35), ("Graph Notebook", 5, 8), ("Course Pack", 30, 60),
      ("Scientific Calculator", 20, 30), ("Highlighters 5pk", 5, 7)]),
    ("Summit Tutoring Centre", "Education", "invoice",
     [("Math Tutoring 1h", 45, 60), ("Chemistry Tutoring 1h", 45, 60), ("Practice Exam Pack", 25, 35)]),
    ("QuickShip Postal Outlet", "Other", "thermal",
     [("Parcel Regular", 15, 30), ("Bubble Mailer", 3, 5), ("Stamps Booklet", 10, 12), ("Tracking Fee", 2, 3)]),
    ("Fresh Press Dry Cleaners", "Other", "thermal",
     [("Suit 2pc", 18, 25), ("Dress Shirt", 4, 6), ("Wool Coat", 22, 30), ("Pants", 8, 11)]),
]

DATE_FORMATS = {
    "iso": lambda d: d.strftime("%Y-%m-%d"),
    "us_slash": lambda d: d.strftime("%m/%d/%Y"),
    "day_first_slash": lambda d: d.strftime("%d/%m/%Y"),
    "long": lambda d: f"{d.strftime('%B')} {d.day}, {d.year}",
    "dd_mon_yy": lambda d: d.strftime("%d-%b-%y").upper(),
    "weekday": lambda d: d.strftime("%a %b %d %Y"),
}


def money(x) -> Decimal:
    return Decimal(str(x)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def fmt(x: Decimal) -> str:
    return f"{x:,.2f}"


@dataclass
class Line:
    left: str = ""
    right: str = ""
    style: str = "normal"  # normal, bold, big, center, small, rule, blank


@dataclass
class Receipt:
    id: str
    store: str
    category: str
    layout: str
    tags: list = field(default_factory=list)
    lines: list = field(default_factory=list)
    total: Decimal = Decimal("0")
    date: date | None = None
    date_format: str | None = None


def build_receipt(rng, idx, store, long, trap, show_date):
    name, category, layout, pool = store
    r = Receipt(id=f"r{idx:02d}", store=name, category=category, layout=layout)
    r.date = date(2026, 1, 5) + timedelta(days=rng.randint(0, 320))
    fmt_name = rng.choice(list(DATE_FORMATS))
    if fmt_name in ("us_slash", "day_first_slash") and r.date.day < 13:
        r.date = r.date.replace(day=rng.randint(13, 28))
    r.date_format = fmt_name if show_date else None
    date_text = DATE_FORMATS[fmt_name](r.date)
    time_text = f"{rng.randint(8, 21):02d}:{rng.randint(0, 59):02d}"
    tax_rate = Decimal("0.13")
    L = r.lines

    header = name.upper() if rng.random() < 0.6 else name
    if layout in ("thermal", "restaurant", "gas") and rng.random() < 0.5:
        header += f" #{rng.randint(100, 9999):04d}"
    L += [Line(header, style="big"),
          Line(f"{rng.randint(10, 999)} {rng.choice(['King St W', 'Main St', 'Queen St E', 'Barton St', 'Dundas Rd'])}", style="center"),
          Line(f"Tel ({rng.randint(200, 999)}) {rng.randint(200, 999)}-{rng.randint(1000, 9999)}", style="center"),
          Line(style="rule")]
    if show_date:
        L.append(Line(f"Date: {date_text}" if rng.random() < 0.5 else date_text, time_text))
    L.append(Line(f"Trans #{rng.randint(10000, 99999)}", f"Reg {rng.randint(1, 9)}", "small"))
    L.append(Line(style="rule"))

    if layout == "gas":
        litres = Decimal(f"{rng.uniform(25, 60):.3f}")
        price = Decimal(f"{rng.uniform(1.42, 1.69):.3f}")
        r.total = money(litres * price)
        hst = money(r.total * tax_rate / (1 + tax_rate))
        L += [Line(f"Pump {rng.randint(1, 12)}  Regular"), Line(f"  {litres} L @ ${price}/L", fmt(r.total)),
              Line(style="rule"), Line("TOTAL", fmt(r.total), "bold"), Line(f"HST incl. {fmt(hst)}", style="small")]
        add_payment(rng, L, r.total, trap, r)
        return r

    if layout == "bill":
        item, lo, hi = pool[0]
        paid = money(rng.uniform(lo, hi))
        previous = paid + money(rng.uniform(0, hi * 0.6)) if rng.random() < 0.7 else paid
        r.total = paid
        r.tags.append("balance")
        L += [Line("PAYMENT RECEIPT", style="bold"), Line(f"Account {rng.randint(1000, 9999)}-{rng.randint(1000, 9999)}"),
              Line(item), Line(style="blank"),
              Line("Previous balance", fmt(previous)), Line("Payment received", fmt(paid), "bold"),
              Line("Balance remaining", fmt(previous - paid)), Line(style="rule"),
              Line(f"Paid by {rng.choice(['VISA', 'Debit', 'Pre-authorized debit'])}")]
        L.append(Line("Thank you for your payment", style="center"))
        return r

    if layout == "hotel":
        _, lo, hi = pool[0]
        nights = rng.randint(1, 4)
        rate = money(rng.uniform(lo, hi))
        room = rate * nights
        accom = money(room * Decimal("0.04"))
        hst = money((room + accom) * tax_rate)
        r.total = room + accom + hst
        r.tags.append("balance")
        L += [Line("GUEST FOLIO", style="bold"), Line(f"Room {rng.randint(101, 420)}", f"{nights} night(s)")]
        for n in range(nights):
            L.append(Line(f"  Room charge night {n + 1}", fmt(rate)))
        L += [Line("Accommodation tax 4%", fmt(accom)), Line("HST 13%", fmt(hst)), Line(style="rule"),
              Line("TOTAL CHARGES", fmt(r.total), "bold"), Line("Payment VISA ****" + str(rng.randint(1000, 9999)), f"-{fmt(r.total)}"),
              Line("BALANCE DUE", "0.00")]
        return r

    n_items = rng.randint(28, 40) if long else rng.randint(2, min(7, len(pool) + 3))
    subtotal = Decimal("0")
    for _ in range(n_items):
        item, lo, hi = rng.choice(pool)
        qty = rng.choice([1, 1, 1, 2]) if layout == "thermal" else 1
        price = money(rng.uniform(lo, hi))
        line_total = price * qty
        subtotal += line_total
        L.append(Line(f"{qty} x {item}" if qty > 1 else item, fmt(line_total)))
    L.append(Line(style="rule"))
    L.append(Line("SUBTOTAL", fmt(subtotal)))

    taxable = subtotal
    if trap == "discount":
        disc = money(subtotal * Decimal(rng.choice(["0.05", "0.10", "0.15"])))
        L.append(Line("Member savings", f"-{fmt(disc)}"))
        taxable = subtotal - disc
    hst = money(taxable * tax_rate)
    L.append(Line("HST 13%", fmt(hst)))
    total = taxable + hst

    if trap == "tip":
        tip = money(total * Decimal(rng.choice(["0.15", "0.18", "0.20"]))) if rng.random() < 0.6 else money(rng.choice([2, 3, 5, 10]))
        L += [Line(style="rule"), Line("AMOUNT", fmt(total)), Line("TIP", fmt(tip)), Line("TOTAL", fmt(total + tip), "big")]
        total += tip
    else:
        L += [Line(style="rule"), Line("TOTAL", fmt(total), "big")]
    if trap == "suggested_tip":
        L += [Line(style="blank"), Line("Suggested gratuity:", style="small")]
        for pct in ("15", "18", "20"):
            t = money(total * Decimal(pct) / 100)
            L.append(Line(f"  {pct}% = {fmt(t)}", f"(total {fmt(total + t)})", "small"))
    r.total = total
    add_payment(rng, L, total, trap, r)
    return r


def add_payment(rng, L, total, trap, r):
    if trap == "cash_change":
        cash = money(((total // 20) + 1) * 20 if rng.random() < 0.7 else ((total // 5) + 1) * 5)
        L += [Line("CASH", fmt(cash)), Line("CHANGE", fmt(cash - total))]
    else:
        L.append(Line(f"{rng.choice(['VISA', 'MASTERCARD', 'DEBIT', 'AMEX'])} ****{rng.randint(1000, 9999)}", fmt(total)))
        L.append(Line("APPROVED", f"Auth {rng.randint(100000, 999999)}", "small"))
    if trap:
        r.tags.append(trap)
    L += [Line(style="blank"), Line(rng.choice(["Thank you!", "Thanks for shopping with us", "Please come again",
                                                "Keep this receipt for returns"]), style="center")]


def load_font(path, size):
    try:
        return ImageFont.truetype(str(FONT_DIR / path), size)
    except OSError:
        return ImageFont.load_default(size)


def render(rng, r, condition):
    mono = r.layout in ("thermal", "restaurant", "gas")
    font_path = rng.choice(MONO_FONTS if mono else SANS_FONTS)
    size = rng.randint(19, 23)
    fonts = {"normal": load_font(font_path, size), "small": load_font(font_path, size - 4),
             "big": load_font(font_path, size + 8)}
    width = rng.choice([520, 560, 600]) if mono else rng.choice([640, 700])
    pad = 28
    line_h = {"normal": size + 9, "bold": size + 9, "small": size + 4, "big": size + 18,
              "center": size + 9, "rule": size, "blank": size}

    paper, ink = (rng.randint(242, 252), rng.randint(15, 45))
    if condition == "low_contrast":
        paper, ink = rng.randint(222, 236), rng.randint(150, 172)
    height = pad * 2 + sum(line_h[l.style] for l in r.lines)
    img = Image.new("L", (width, height), paper)
    d = ImageDraw.Draw(img)

    y = pad
    for line in r.lines:
        font = fonts.get(line.style, fonts["normal"])
        stroke = 1 if line.style in ("bold", "big") else 0
        if line.style == "rule":
            d.text((pad, y), ("-" if mono else "_") * 80, font=fonts["small"], fill=ink)
        elif line.style in ("big", "center") and not line.right:
            w = d.textlength(line.left, font=font)
            d.text(((width - w) / 2, y), line.left, font=font, fill=ink, stroke_width=stroke, stroke_fill=ink)
        else:
            d.text((pad, y), line.left, font=font, fill=ink, stroke_width=stroke, stroke_fill=ink)
            if line.right:
                w = d.textlength(line.right, font=font)
                d.text((width - pad - w, y), line.right, font=font, fill=ink, stroke_width=stroke, stroke_fill=ink)
        y += line_h[line.style]

    if condition == "rotated":
        table = rng.randint(90, 150)
        canvas = Image.new("L", (width + 120, height + 120), table)
        canvas.paste(img, (60, 60))
        angle = rng.uniform(3, 8) * rng.choice([-1, 1])
        img = canvas.rotate(angle, resample=Image.BICUBIC, expand=True, fillcolor=table)
    elif condition == "blurry":
        img = img.filter(ImageFilter.GaussianBlur(rng.uniform(1.3, 2.1)))
    return img, font_path


def plan(rng):
    conditions = ["clean"] * 18 + ["rotated"] * 11 + ["blurry"] * 11 + ["low_contrast"] * 10
    rng.shuffle(conditions)
    stores = [STORES[i % len(STORES)] for i in range(N_RECEIPTS)]
    rng.shuffle(stores)
    no_date = set(rng.sample(range(N_RECEIPTS), 3))
    long_candidates = [i for i, s in enumerate(stores) if s[2] == "thermal" and len(s[3]) >= 6]
    long = set(rng.sample(long_candidates, 6))

    specs = []
    for i, store in enumerate(stores):
        layout = store[2]
        if layout == "restaurant":
            trap = rng.choice(["tip", "tip", "suggested_tip"])
        elif layout in ("thermal", "gas"):
            trap = rng.choice(["cash_change", "discount", None, None]) if layout == "thermal" else rng.choice(["cash_change", None])
        else:
            trap = None
        specs.append((i, store, i in long, trap, i not in no_date, conditions[i]))
    return specs


def pick_holdout(rng, labels):
    holdout = set()
    for condition in ("clean", "rotated", "blurry", "low_contrast"):
        ids = [l["id"] for l in labels if l["condition"] == condition]
        holdout |= set(rng.sample(ids, round(len(ids) * HOLDOUT_FRAC)))
    return holdout


def main():
    rng = random.Random(SEED)
    IMAGES.mkdir(exist_ok=True)
    labels = []
    for i, store, long, trap, show_date, condition in plan(rng):
        r = build_receipt(rng, i + 1, store, long, trap, show_date)
        img, font = render(rng, r, condition)
        file = f"images/{r.id}.jpg"
        img.save(HERE / file, quality=85)
        tags = [condition] + (["long"] if long else []) + r.tags
        labels.append({
            "id": r.id, "file": file, "store": r.store, "total": float(r.total),
            "date": r.date.isoformat() if show_date else None, "date_format": r.date_format,
            "category": r.category, "condition": condition, "layout": r.layout, "tags": tags,
            "font": Path(font).stem,
        })

    holdout = pick_holdout(rng, labels)
    for l in labels:
        l["split"] = "holdout" if l["id"] in holdout else "dev"
    (HERE / "labels.json").write_text(json.dumps(labels, indent=2) + "\n")
    print(f"wrote {len(labels)} receipts ({len(holdout)} held out) to {IMAGES}")


if __name__ == "__main__":
    main()
