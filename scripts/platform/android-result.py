"""Extract the release app's result from the Android accessibility tree."""
import json
import sys
from pathlib import Path
from xml.etree import ElementTree

prefix = "react-hash-result "
for node in ElementTree.parse(sys.argv[1]).iter("node"):
    label = node.get("content-desc", "")
    if node.get("package") == "org.reacthash.probe" and label.startswith(prefix):
        result = json.loads(label[len(prefix):])
        Path(sys.argv[2]).write_text(json.dumps(result) + "\n", encoding="utf-8")
        break
else:
    sys.exit(1)
