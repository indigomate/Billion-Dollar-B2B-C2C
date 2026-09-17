import { FIREBASE_AUTH_EMAILS, FIREBASE_AUTH_SMS, HIDI_AUTH_ACTION_PATH } from "../src/lib/hidi-email";

console.log("Customize action URL: https://hidijobs.com" + HIDI_AUTH_ACTION_PATH);
console.log("Sender name: HIDI");
console.log("From: noreply@hidijobs.com");
console.log("Reply to: support@hidijobs.com\n");

for (const template of Object.values(FIREBASE_AUTH_EMAILS)) {
  console.log("========== " + template.consoleLabel + " ==========");
  console.log("Subject: " + template.subject);
  console.log(template.html);
  console.log("\n");
}

console.log("========== SMS verification ==========");
console.log(FIREBASE_AUTH_SMS);
