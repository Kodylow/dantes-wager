import re,json
t=open('longfellow-inferno.txt',encoding='utf-8-sig').read()
t=t[t.index('*** START'):t.index('*** END')]
parts=re.split(r'(?m)^\s*(?:Inferno:?\s*)?Canto ([IVXL]+)\.?\s*$',t)
R={'I':1,'V':5,'X':10,'L':50}
def rn(s):
    v=[R[c] for c in s]; return sum(-a if i+1<len(v) and a<v[i+1] else a for i,a in enumerate(v))
d={}
for n,b in zip(parts[1::2],parts[2::2]):
    L=[l.strip() for l in b.split('\n') if l.strip()]
    d[rn(n)]=L
json.dump(d,open('inferno.json','w'),ensure_ascii=False,indent=0)
print(len(d),{k:len(v) for k,v in d.items()},sum(map(len,d.values())))
