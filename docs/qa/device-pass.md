# Manual device pass

Run this on a real Android phone with Chrome. Use a clean seed and a disposable account for the
destructive steps. iOS and VoiceOver are not covered by this pass; mark them unverified until an
iPhone is available.

## Install and shell

- [ ] Open `https://<domain>/login` in Chrome. Sign in with Google.
- [ ] Use **Install app** or Chrome's “Add to Home screen”. Launch from the icon.
- [ ] The status bar and bottom navigation do not overlap content; safe-area padding holds in
      portrait and landscape.
- [ ] Pull-to-refresh does not break the fixed bottom navigation.
- [ ] Rotate the phone; the layout remains usable and no text is clipped.

## Touch and layout

- [ ] Tap targets are at least 44 px, including the account menu, toast dismiss, and small buttons.
- [ ] Inputs are 16 px on focus; tapping an input does not zoom the page.
- [ ] There is no horizontal scroll at 390 px or 320 px (use Chrome device toolbar for 320).
- [ ] Long group names, long display names, and ₱ amounts wrap without overlapping.
- [ ] The bottom sheet (settle, invite, close account) is reachable one-handed and closes with the
      back gesture.

## Flows

- [ ] Invite link opens `/join/<token>`; after Google sign-in it returns to the invite, not the empty
      dashboard.
- [ ] Add an expense: description, cost, payer, split method, save.
- [ ] Settle up: select a pair, record a payment, undo it.
- [ ] Comment, edit, delete; the confirmations name the record.
- [ ] Close a disposable account; the app returns to `/login` and the old session is gone.
- [ ] `/privacy` is readable and the back button returns to the app.

## Offline and PWA

- [ ] Turn on airplane mode after the first load. The shell opens and shows an offline or recoverable
      state; writes do not silently disappear.
- [ ] Turn the network back on; the next action succeeds without a reload.
- [ ] The installed app uses the same account session as Chrome.

## TalkBack

- [ ] Enable TalkBack. The skip link, headings, buttons, and form labels are announced.
- [ ] Money direction is announced in words (“owes you”, “you owe”), not colour alone.
- [ ] The group tabs and balance/expense/activity switch announce their selected state.
- [ ] Error alerts are announced and focus moves to the error.
- [ ] The account menu and bottom sheets trap focus and return it on close.

## Report

Record the device, Chrome version, Android version, and a screenshot or log for every failure. Open
an issue with the screen, the expected result, and the actual result.
