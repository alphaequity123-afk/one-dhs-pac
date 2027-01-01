"""Build the One DHS explorer from the four Minnesota DHS Employment First workbooks.
Usage: python scripts/import-employment-first.py <directory with original .xlsx downloads>
Requires openpyxl. Only aggregate worksheets are read. No totals are reconstructed.
"""
from pathlib import Path
import sys, json, hashlib
from collections import defaultdict, Counter
from openpyxl import load_workbook

directory = Path(sys.argv[1])
root = Path(__file__).resolve().parents[1]
out = root / "public" / "data" / "employment-first"
meta = root / "data" / "program"
years = [2022, 2023, 2024]
programs = ["All Programs", "All Waiver Programs", "BI Waiver", "CAC Waiver", "CADI Waiver",
            "CDCS Participant", "DD Waiver", "MaEpd Program", "Mental Health Services"]
ages = ["All Ages","16-17 yrs.","18-22 yrs.","23-24 yrs.","25-34 yrs.","35-44 yrs.","45-54 yrs.","55-64 yrs."]
sources = {}
def book(n):
    f, = directory.glob(f"*{n}.xlsx")
    sources[n] = hashlib.sha256(f.read_bytes()).hexdigest()
    return load_workbook(f, read_only=True, data_only=True)
def dump(o):
    return json.dumps(o, separators=(",",":"), ensure_ascii=False, allow_nan=False)
def cell(x):
    if x in ["<6","Not Available"]: return x
    assert x is not None and x != "", x
    x = float(x)
    assert x >= 0
    return int(x) if x.is_integer() else x

headers = [["Total Population", "# Working", "% Total Working", "# Earning $600+/month",
           "% $600+/month", "# Earning $1-599/month", "% $1-599/month", "# No Income", "% No Income"],
           ["Total # Working","# Competitive Employer","% CIE","# Provider Employed",
           "% Provider Employed","CIE-AvgMonthlyIncome","Provider-AvgMonthlyIncome"]]
index = dict(years=years,programs=programs,ages=ages,fields=headers,sha256=sources)
chunks = {}
for scope,n,wage_id in [('County',682672,667813),('Provider',682673,667814)]:
    wb = book(n)
    records = defaultdict(dict)
    counts = []
    for part,suffix in enumerate(["Earnings","EmployerTypes"]):
        sheet = wb[scope+"_"+suffix]
        it = iter(sheet.values)
        h = list(next(it))
        expected = [scope+"Name","SFY","Program Area","Age Groups"]+headers[part]
        assert (h[-1:]+h[:-1] if scope=="County" else h) == expected, h
        k=0
        for row in it:
            who,fy,program,age,*cells = row[-1:]+row[:-1] if scope=="County" else row
            who = who.strip()
            key = str((programs.index(program.strip()) * len(ages) + ages.index(age.strip())) * len(years) + years.index(fy))
            pair = records[who].setdefault(key,[None,None])
            assert pair[part] is None, (who,key)
            pair[part] = [cell(v) for v in cells]
            for i in ([2,4,6,8] if part==0 else [2,4]):
                assert isinstance(pair[part][i],str) or 0<=pair[part][i]<=1
            k+=1
        counts.append(k)
    names = sorted(records,key=lambda v:(v not in ['All Providers','Statewide'], v!='No Day Service Provider',v.casefold()))
    assert names[0] in ('Statewide','All Providers')
    print(scope,len(names),counts)
    print('combinations',sum(len(r) for r in records.values()),'missing sections',Counter((a is None,b is None) for byKey in records.values() for a,b in byKey.values()))
    if scope=='County':print(names)
    print('Unusual entries',[(name,records[name].get('2')) for name in names if name in ['Hennepin','Rice','Anoka','No Day Service Provider','4 ABC HOME CARE SERVICES']])
    # Each chunk is keyed by entity and program/age/year. Only one chunk is needed for a selected group.
    locations={}
    for i in range(0,len(names),16):
        part = {name:records[name] for name in names[i:i+16]}
        buf = dump(part)
        fname=scope.lower()+'-'+hashlib.sha256(buf.encode()).hexdigest()[:12]+'.json'
        chunks[fname]=buf
        for name in part: locations[name]=fname
    wages=[]
    for row in book(wage_id).active.values:
        title,value = row[1:3] if scope=='County' else row[0:2]
        if not title or value is None or value=='Number of people':continue
        assert isinstance(value,int) or value=='<10', value
        if title=='Total':break
        wages.append([title.strip(),value])
    assert title=='Total' and value==3570
    assert len(set(r[0] for r in wages))==len(wages)
    print('14(c)',len(wages),Counter(r[1]=='<10' for r in wages))
    index[scope] = dict(names=names,locations=locations,counts=counts,wages=wages,total=value)
    if scope=="County":index['initial'] = records[names[0]]
    else:
        for i in range(3):
            for a,b in zip(index['initial'][str(i)],records[names[0]][str(i)]):
                assert all(abs(x-y)<1e-8 for x,y in zip(a,b))
assert index['County']['counts']==[15093,12571] and index['Provider']['counts']==[19249,16020]
assert index['initial']['2'][0][:2]==[81852,28025]
assert index['initial']['2'][1][1]==17954
out.mkdir(parents=True,exist_ok=True)
meta.mkdir(parents=True,exist_ok=True)
for name,content in chunks.items():
    (out/name).write_text(content, encoding='utf8')
(meta/'employment-index.json').write_text(dump(index),encoding='utf8')
print(len(chunks),'files',sum(len(c) for c in chunks.values()),'bytes')
