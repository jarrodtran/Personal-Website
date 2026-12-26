/**
 * Saves questions the Ask Jarrod chat could not answer to this spreadsheet.
 * Setup steps: docs/unanswered-questions.md in the website's repository.
 *
 * @OnlyCurrentDoc
 */

var SHEET = "Questions";
var MAX_LENGTH = 300;
var MAX_PER_DAY = 200;

// Run this once from the editor. It asks for permission and adds the headings.
function setup() {
  questionsSheet();
}

function doPost(e) {
  var text = (e && e.postData && e.postData.contents) || "";
  // A cell starting with one of these could run as a formula.
  text = text
    .replace(/\s+/g, " ")
    .replace(/^[\s=+\-@']+/, "")
    .slice(0, MAX_LENGTH);
  if (text) {
    var lock = LockService.getScriptLock();
    if (lock.tryLock(10000)) {
      try {
        save(text);
      } finally {
        lock.releaseLock();
      }
    }
  }
  return ContentService.createTextOutput("ok");
}

function save(text) {
  var today = Utilities.formatDate(
    new Date(),
    Session.getScriptTimeZone(),
    "yyyy-MM-dd",
  );
  var store = PropertiesService.getScriptProperties();
  var count =
    store.getProperty("day") === today ? +store.getProperty("count") : 0;
  if (count >= MAX_PER_DAY) return;
  questionsSheet().appendRow([today, text]);
  store.setProperties({ day: today, count: String(count + 1) });
}

function questionsSheet() {
  var book = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = book.getSheetByName(SHEET);
  if (!sheet) {
    sheet = book.insertSheet(SHEET, 0);
    sheet.appendRow(["Date", "Question"]);
    sheet.setFrozenRows(1);
    sheet.setColumnWidth(2, 600);
  }
  return sheet;
}
