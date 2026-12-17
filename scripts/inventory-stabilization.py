"""Read-only repository inventory; never inspect local secrets or uploaded files."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
routes = []
for file in sorted((ROOT / "frontend/src/app").rglob("page.tsx")):
    parts = [p for p in file.parent.relative_to(ROOT / "frontend/src/app").parts if not p.startswith("(")]
    routes.append({"route": "/" + "/".join(parts), "source": file.relative_to(ROOT).as_posix()})
controllers = []
for file in sorted((ROOT / "backend/src").rglob("*controller.ts")):
    source = file.read_text(encoding="utf-8")
    controllers.append({"source": file.relative_to(ROOT).as_posix(), "controllers": re.findall(r"@Controller\(\s*(?:['\"]([^'\"]*)['\"])?\s*\)", source), "actions": [{"method": m[0].upper(), "path": m[1]} for m in re.findall(r"@(Get|Post|Put|Patch|Delete)\(\s*(?:['\"]([^'\"]*)['\"])?\s*\)", source)]})
report = {"sourceOnly": True, "runtimeAcceptance": False, "routes": routes, "controllers": controllers, "backendModules": [p.relative_to(ROOT).as_posix() for p in sorted((ROOT / "backend/src").rglob("*.module.ts"))],
          "backendSuites": [p.relative_to(ROOT).as_posix() for p in sorted((ROOT / "backend/src").rglob("*.spec.ts"))],
          "pythonSuites": [p.relative_to(ROOT).as_posix() for p in sorted((ROOT / "ai-service/tests").glob("test_*.py"))],
          "migrations": [p.name for p in sorted((ROOT / "backend/scripts/migrations").glob("*.sql"))]}
target = ROOT / "docs/testing/results/stabilization-inventory.json"
target.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
print(json.dumps({"routes": len(routes), "controllerFiles": len(controllers), "backendSuites": len(report["backendSuites"]), "pythonSuites": len(report["pythonSuites"]), "migrations": len(report["migrations"])}))
