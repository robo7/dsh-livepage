# Fixture workbook only. Read the literal values in its first five columns.
import zipfile
import xml.etree.ElementTree as ET
from collections import defaultdict

with zipfile.ZipFile("11.xlsx") as workbook:
    rows = ET.fromstring(workbook.read("xl/worksheets/sheet1.xml")).findall(".//{*}row")
values = [[c.findtext("{*}v") for c in row][:5] for row in rows]
assert values[0] == ["日期", "门店", "销售额", "退款额", "目标额"]
stores = defaultdict(lambda: [0,0,0])
for _, name, gross, refund, target in values[1:]:
    stores[name] = [x+int(y) for x,y in zip(stores[name], (gross,refund,target))]
print("NOV_NET", sum(g-f for g,f,t in stores.values()), "MISSED", sum(g-f<t for g,f,t in stores.values()))
