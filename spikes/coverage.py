import json,urllib.request,re,collections,sys
I="https://indexer.onyx.testnets.gno.land/graphql/query"
def q(s):
    r=urllib.request.Request(I,data=json.dumps({"query":s}).encode(),headers={"content-type":"application/json"})
    return json.load(urllib.request.urlopen(r,timeout=180))
top=q("{ latestBlockHeight }")["data"]["latestBlockHeight"]
# block time estimate
start=int(sys.argv[1]) if len(sys.argv)>1 else top-400000
ev=collections.defaultdict(lambda: {"types":set(),"addr_types":set(),"n":0})
callers=collections.defaultdict(set)
step=5000
for lo in range(start,top,step):
    s='{ getTransactions(where:{success:{eq:true}, block_height:{gt:%d, lt:%d}}) { messages { value { ... on MsgCall { caller pkg_path func } } } response { events { __typename ... on GnoEvent { type pkg_path attrs { key value } } ... on TransferEvent { from to } } } } }'%(lo,lo+step)
    try: txs=q(s)["data"]["getTransactions"] or []
    except Exception as e: print("err",lo,e); continue
    for t in txs:
        for m in t.get("messages") or []:
            v=m.get("value") or {}
            if v.get("pkg_path"): callers[v["pkg_path"]].add(v["caller"])
        for e in (t.get("response") or {}).get("events") or []:
            if not e or not e.get("pkg_path"): continue
            d=ev[e["pkg_path"]]; d["n"]+=1; d["types"].add(e["type"])
            if any(re.fullmatch(r"g1[0-9a-z]{38}",a.get("value") or "") for a in e.get("attrs") or []): d["addr_types"].add(e["type"])
    print(lo,len(txs),file=sys.stderr)
called=set(callers)
print("realms called:",len(called))
print("realms emitting events:",len(ev))
print("realms emitting address-bearing events:",sum(1 for d in ev.values() if d["addr_types"]))
print("called realms with NO events:",len(called-set(ev)))
json.dump({k:{"types":sorted(v["types"]),"addr_types":sorted(v["addr_types"]),"n":v["n"],"callers":len(callers.get(k,()))} for k,v in ev.items()},open("coverage.json","w"),indent=1)
json.dump({k:len(v) for k,v in callers.items()},open("callers.json","w"))
