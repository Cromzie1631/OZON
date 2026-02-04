import { initSheets } from "../services/initSheets.js";

initSheets()
  .then(() => console.log("✅ Init complete. Sheets: items, audit, exports, dicts, settings"))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
