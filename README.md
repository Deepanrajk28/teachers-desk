# Duty Reminder: build the APK

1. Install Node.js (LTS) on your laptop.
2. In this folder:
   npm install
   npx expo install --fix        # aligns package versions with the Expo SDK
3. One-time Expo setup (free account at expo.dev):
   npm install -g eas-cli
   eas login
   eas build:configure           # accept defaults, keep the existing eas.json
4. Build:
   eas build -p android --profile preview
5. After 10-15 minutes you get a download link for the .apk. Send that file to the other person.
   They open it and allow "Install unknown apps" when asked.

If the build fails, copy the last 30 lines of the log and send them to Claude.
