import base64
import json
import re
from pathlib import Path

import qrcode
from qrcode.image.svg import SvgPathImage

root = Path(__file__).resolve().parent.parent
payments = (root / "payments.mjs").read_text()
match = re.search(r"export const cryptoAddresses=\{([^}]+)\}", payments)
if not match:
    raise SystemExit("Impossible de lire les adresses crypto de payments.mjs")

addresses = dict(re.findall(r"(BTC|ETH|LTC):'([^']+)'", match.group(1)))
if set(addresses) != {"BTC", "ETH", "LTC"}:
    raise SystemExit("Trois adresses crypto (BTC, ETH et LTC) sont requises")

details = {}
for currency, address in addresses.items():
    code = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=2)
    code.add_data(address)
    code.make(fit=True)
    svg = code.make_image(image_factory=SvgPathImage).to_string(encoding="utf-8")
    details[currency] = {
        "address": address,
        "qr": "data:image/svg+xml;base64," + base64.b64encode(svg).decode("ascii"),
    }

(root / "crypto-qr.json").write_text(json.dumps(details, separators=(",", ":")) + "\n")
