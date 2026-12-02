"""生成 js/lunar-data.js：农历每月初一的公历日期、月份、是否闰月，以及二十四节气。

    pip install lunar_python
    python tools/gen_lunar_data.py 2025-12-01 2041-02-28

页面本身不需要任何农历库，只读这张表；想延长年份就改起止日期重跑一次。
"""
import json
import sys
from datetime import date, timedelta
from pathlib import Path

from lunar_python import Solar


def build(start: date, end: date) -> dict:
    months, terms = [], {}
    d = start
    while d <= end:
        lunar = Solar.fromYmd(d.year, d.month, d.day).getLunar()
        if lunar.getDay() == 1:
            m = lunar.getMonth()
            months.append([d.isoformat(), abs(m), 1 if m < 0 else 0])
        name = lunar.getJieQi()
        if name:
            terms[d.isoformat()] = name
        d += timedelta(days=1)
    return {"range": [start.isoformat(), end.isoformat()], "months": months, "terms": terms}


if __name__ == "__main__":
    a, b = (sys.argv[1:3] + ["2025-12-01", "2041-02-28"][len(sys.argv[1:3]):])
    data = build(date.fromisoformat(a), date.fromisoformat(b))
    out = Path(__file__).resolve().parent.parent / "js" / "lunar-data.js"
    out.write_text(
        "/* 农历月表（每月初一的公历日期、月份、是否闰月）和二十四节气，"
        + " 到 ".join(data["range"])
        + "。\n   用 lunar_python 生成，见 tools/gen_lunar_data.py。 */\nwindow.SUISHI_LUNAR = "
        + json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        + ";\n",
        encoding="utf-8",
    )
    print(out, len(data["months"]), "months,", len(data["terms"]), "terms")
