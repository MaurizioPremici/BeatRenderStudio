#!/usr/bin/env python3
"""Change only mcp_servers.beatrender. Preserve other Hermes settings."""
import argparse, copy, datetime, io, json, os, pathlib, tempfile
from ruamel.yaml import YAML
from ruamel.yaml.comments import CommentedMap
p=argparse.ArgumentParser()
p.add_argument("action",choices=["register","rollback"])
p.add_argument("--root",required=True)
p.add_argument("--node")
a=p.parse_args()
root=pathlib.Path(a.root).resolve()
home=pathlib.Path.home()
config=home/".hermes"/"config.yaml"
meta=root/".install-runtime"/"registration.json"
if config.is_symlink() or not config.is_file() or config.stat().st_uid!=os.getuid():
    raise SystemExit("Configurazione Hermes non disponibile o non regolare: "+str(config))
yaml=YAML(typ="rt")
yaml.preserve_quotes=True
yaml.width=120
original=config.read_bytes()
doc=yaml.load(original.decode("utf-8"))
if not isinstance(doc,dict): raise SystemExit("Configurazione YAML non valida")
servers=doc.get("mcp_servers")
if servers is not None and not isinstance(servers,dict): raise SystemExit("mcp_servers non e una mappa")
def atomic_write(path,data,expected=None):
    if expected is not None and path.read_bytes()!=expected:
        raise RuntimeError("Il file e cambiato durante l'installazione; nessuna sovrascrittura")
    fd,tmp=tempfile.mkstemp(prefix=".beatrender-",dir=path.parent)
    try:
        with os.fdopen(fd,"wb") as stream:
            os.fchmod(stream.fileno(),0o600)
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        if expected is not None and path.read_bytes()!=expected:
            raise RuntimeError("Configurazione modificata contemporaneamente")
        os.replace(tmp,path)
    finally:
        if os.path.exists(tmp): os.unlink(tmp)
def encoded(value):
    out=io.StringIO()
    yaml.dump(value,out)
    result=out.getvalue().encode("utf-8")
    if not isinstance(yaml.load(result.decode("utf-8")),dict): raise RuntimeError("YAML round-trip fallito")
    return result
if a.action=="register":
    node=pathlib.Path(a.node or "").resolve()
    server=root/"mcp"/"server.cjs"
    if not node.is_file() or not os.access(node,os.X_OK) or not server.is_file():
        raise SystemExit("Runtime MCP non disponibile")
    target={"command":str(node),"args":[str(server)],"enabled":True}
    if servers is not None and servers.get("beatrender")==target and meta.exists():
        print("BeatRender MCP gia registrato"); raise SystemExit(0)
    backup_dir=home/".hermes"/"backups"/("beatrender-010-"+datetime.datetime.now().strftime("%Y%m%d-%H%M%S-%f"))
    backup_dir.mkdir(mode=0o700,parents=True,exist_ok=False)
    backup=backup_dir/"config.yaml"
    atomic_write(backup,original)
    previous_present=servers is not None and "beatrender" in servers
    if servers is None:
        doc["mcp_servers"]=CommentedMap()
        servers=doc["mcp_servers"]
    servers["beatrender"]=CommentedMap(target)
    result=encoded(doc)
    meta.parent.mkdir(mode=0o700,parents=True,exist_ok=True)
    atomic_write(meta,json.dumps({"config":str(config),"backup":str(backup),"target":target,"previousPresent":previous_present},indent=2).encode("utf-8"))
    atomic_write(config,result,original)
    print("MCP beatrender registrato. Backup privato: "+str(backup))
else:
    record=json.loads(meta.read_text(encoding="utf-8"))
    if record.get("config")!=str(config) or servers is None or servers.get("beatrender")!=record.get("target"):
        raise SystemExit("Registrazione attuale diversa: nulla modificato")
    old=yaml.load(pathlib.Path(record["backup"]).read_text(encoding="utf-8"))
    if record["previousPresent"]:
        servers["beatrender"]=copy.deepcopy(old["mcp_servers"]["beatrender"])
    else:
        servers.pop("beatrender",None)
        if not servers and "mcp_servers" not in old: doc.pop("mcp_servers",None)
    atomic_write(config,encoded(doc),original)
    print("MCP precedente ripristinato; altri server e modello non modificati.")
