"""Parse + validate a group file (.xlsx/.csv). Pure Python, no app imports."""
import csv, io, re
from dataclasses import dataclass, field
from datetime import date, datetime

ALIASES = {
    "full_name": {"full_name", "name", "الاسم", "الاسم الكامل"},
    "nationality": {"nationality", "الجنسية"},
    "passport": {"passport", "passport_no", "رقم الجواز"},
    "visa": {"visa", "visa_no", "رقم التأشيرة"},
    "date": {"date", "preferred_date", "التاريخ"},
    "period": {"period", "time", "الوقت", "الفترة"},
}
PASSPORT_RE = re.compile(r"^[A-Z0-9]{6,9}$")
VISA_RE = re.compile(r"^[A-Z0-9]{6,20}$")
MAX_ROWS = 2000


@dataclass
class Row:
    full_name: str
    nationality: str
    passport: str
    visa: str | None
    date: date
    period: str


@dataclass
class ImportResult:
    rows: list[Row] = field(default_factory=list)
    errors: list[dict] = field(default_factory=list)  # {"row": n, "error": str}


def _norm_header(h) -> str | None:
    h = str(h or "").strip().lower().replace(" ", "_") if str(h or "").isascii() else str(h).strip()
    for key, names in ALIASES.items():
        if h in names or h.replace("_", " ") in names:
            return key
    return None


def _parse_date(v) -> date:
    if isinstance(v, datetime):
        return v.date()
    if isinstance(v, date):
        return v
    s = str(v).strip()
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y"):
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            pass
    raise ValueError("invalid date (use YYYY-MM-DD or DD/MM/YYYY)")


def _read_table(filename: str, data: bytes) -> list[list]:
    if filename.lower().endswith(".xlsx"):
        from openpyxl import load_workbook
        ws = load_workbook(io.BytesIO(data), read_only=True, data_only=True).active
        return [list(r) for r in ws.iter_rows(values_only=True)]
    if filename.lower().endswith(".csv"):
        return list(csv.reader(io.StringIO(data.decode("utf-8-sig"))))
    raise ValueError("unsupported file type (use .xlsx or .csv)")


def parse_group_file(filename: str, data: bytes) -> ImportResult:
    table = _read_table(filename, data)
    res = ImportResult()
    if not table:
        res.errors.append({"row": 0, "error": "empty file"})
        return res
    cols = {i: _norm_header(h) for i, h in enumerate(table[0])}
    missing = {"full_name", "nationality", "passport", "date"} - set(cols.values())
    if missing:
        res.errors.append({"row": 1, "error": f"missing columns: {sorted(missing)}"})
        return res
    if len(table) - 1 > MAX_ROWS:
        res.errors.append({"row": 0, "error": f"too many rows (max {MAX_ROWS})"})
        return res

    seen: set[tuple[str, date]] = set()
    for n, raw in enumerate(table[1:], start=2):
        rec = {cols[i]: (str(v).strip() if v is not None else "") for i, v in enumerate(raw) if cols.get(i)}
        if not any(rec.values()):
            continue
        try:
            name = rec.get("full_name", "")
            if len(name) < 3:
                raise ValueError("full_name required")
            nat = rec.get("nationality", "")
            if not nat:
                raise ValueError("nationality required")
            passport = rec.get("passport", "").upper().replace(" ", "")
            if not PASSPORT_RE.match(passport):
                raise ValueError("passport must be 6-9 letters/digits")
            visa = rec.get("visa", "").upper().replace(" ", "") or None
            if visa and not VISA_RE.match(visa):
                raise ValueError("visa must be 6-20 letters/digits")
            d = _parse_date(raw[[i for i, k in cols.items() if k == "date"][0]])
            if d < date.today():
                raise ValueError("date is in the past")
            key = (passport, d)
            if key in seen:
                raise ValueError("duplicate passport for same date")
            seen.add(key)
            res.rows.append(Row(name, nat, passport, visa, d, rec.get("period") or "any"))
        except ValueError as e:
            res.errors.append({"row": n, "error": str(e)})
    return res
