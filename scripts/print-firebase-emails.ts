import {
  FIREBASE_AUTH_EMAILS,
  FIREBASE_AUTH_SMS,
  HIDI_AUTH_ACTION_PATH,
  HIDI_EMAIL_FROM,
  HIDI_EMAIL_FROM_NAME,
  HIDI_EMAIL_REPLY_TO,
} from "../src/lib/hidi-email";

console.log("Customize action URL: https://hidijobs.com" + HIDI_AUTH_ACTION_PATH);
console.log("Sender name: " + HIDI_EMAIL_FROM_NAME);
console.log("From: " + HIDI_EMAIL_FROM);
console.log("Reply to: " + HIDI_EMAIL_REPLY_TO + "\n");

for (const template of Object.values(FIREBASE_AUTH_EMAILS)) {
  console.log("========== " + template.consoleLabel + " ==========");
  console.log("Subject: " + template.subject);
  console.log(template.html);
  console.log("\n");
}

console.log("========== SMS verification ==========");
console.log(FIREBASE_AUTH_SMS);
