# Your own receipts

Drop photos of real receipts here (JPEG, PNG, GIF or WebP) and add a `labels.csv` in this folder:

```
file,store,total,date,category
tims.jpg,Tim Hortons,6.25,2026-09-20,Food & Dining
gas.png,Esso,58.81,,Transportation
```

- `total` is what you actually paid, including tax and tip
- `date` is YYYY-MM-DD, or empty if the receipt has no date
- `category` has to be one of the app's categories

`run_eval.py` picks these up automatically and reports them as their own group. Everything in this folder except this README is git-ignored so your receipts never get committed.
