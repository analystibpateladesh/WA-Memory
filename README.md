
# WAMemory

**Cross-platform message capture and organisation for WhatsApp and other messaging applications.**

[Live Website](https://wampa.netlify.app)

WAMemory is a message management utility designed to address a common problem: useful information is frequently shared in conversations, but becomes difficult to retrieve as chats grow.

The project provides two message-capture workflows:

- A desktop browser extension that integrates with WhatsApp Web.
- A mobile Progressive Web App (PWA) that uses a manual copy-and-paste workflow.

The desktop experience also includes **Shield**, a privacy feature that obscures supported WhatsApp content during screen-sharing and presentations.

WAMemory focuses on message capture, metadata, notes, categories, reminders and retrieval. It does not depend on AI features.

---

## Project website

**Production website:** https://wampa.netlify.app

The website provides the product overview, desktop and mobile workflows, installation guidance and feature documentation.


https://github.com/user-attachments/assets/ef77a791-16bb-4d71-a4d1-bb5c32a6366a


## Components

### Desktop browser extension

The extension works alongside WhatsApp Web and provides a way to capture messages without manually transferring their text into a separate application.

Capabilities include:

- Capture individual messages from WhatsApp Web.
- Retain message text and sender or chat information where available.
- Organise saved entries using categories.
- Attach notes or comments.
- Set reminders for follow-up actions.
- Save supported message attachments where the extension and browser expose the required data.
- Review and manage saved entries through the WAMemory dashboard.

The extension interacts with the WhatsApp Web interface. Changes to that interface or browser permissions may affect compatibility.

### Mobile Progressive Web App

The mobile PWA provides a separate workflow for saving information from WhatsApp or other applications.

The workflow is intentionally manual:

1. Copy one or more messages from the source application.
2. Open WAMemory.
3. Paste the copied content.
4. Review the captured text.
5. Enter or correct sender and group information where necessary.
6. Add a category, note or reminder.
7. Save the entry.

This approach allows users to organise copied content without requiring the PWA to access another application's private conversation database.

### Shield : desktop privacy

Shield is a desktop-only feature intended for screen-sharing, meetings, presentations and recordings.

It obscures supported WhatsApp content to reduce the risk of accidentally exposing private conversations. A keyboard shortcut can be used to reveal content when required. Cursor-based reveal behaviour is available where supported by the implementation.

Shield is a visual privacy layer, not a security boundary. It should not be treated as a guarantee that every interface element will be hidden.

---
<img width="687" height="802" alt="image" src="https://github.com/user-attachments/assets/dcdf730f-b752-4ee0-a3a1-b6246737d41f" />
<img width="1640" height="1015" alt="image" src="https://github.com/user-attachments/assets/681ae83b-b376-48e6-a7a2-35f58c08e33f" />
<img width="1911" height="922" alt="image" src="https://github.com/user-attachments/assets/2f047c31-6f48-484b-8e35-c4237a9f91c6" />



## Message management

WAMemory brings saved information into one place so entries can be reviewed and retrieved later.

Depending on the component and build, saved entries can include:

- Message content.
- Sender and chat or group details.
- Saved date and time.
- Category.
- Personal note or comment.
- Reminder date and time.
- Completion status.
- Associated media, where supported.

The dashboard provides the central interface for reviewing and managing saved entries.

## Reminders and follow-ups

Reminders can be associated with saved messages that require a later action. Typical use cases include payment follow-ups, document requests, appointments, tasks and messages that need a response.

The saved message remains the reference point for the reminder, reducing the need to search through the original conversation.

## Privacy and data handling

WAMemory uses different capture models on desktop and mobile:

- **Desktop:** The extension interacts with WhatsApp Web and the information made available through browser APIs.
- **Mobile:** The PWA receives content explicitly copied and pasted by the user.
- **Media:** Attachment handling depends on the capabilities of the relevant component. In the PWA, users select media manually.
- **Metadata:** Sender names, group names and other details that are not present in captured content may need to be entered manually.

Review the source code, browser permissions and storage implementation of the version you install before using it with sensitive information.
https://github.com/user-attachments/assets/8e3ba595-a1aa-4130-9d2a-c1c6eaa09b1d


## Installation
### Desktop extension

For a packaged release, follow the browser-specific installation instructions on the [project website](https://wampa.netlify.app).

For local development in a Chromium-based browser:

1. Clone or download the repository.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode**.
4. Select **Load unpacked**.
5. Choose the extension directory containing `manifest.json`.
6. Open WhatsApp Web and test the extension.

The extension directory and build steps must match the actual repository layout. Firefox and Safari may require browser-specific packages and configuration; a Chromium package should not be assumed to work unchanged in those browsers.

### Mobile PWA

1. Open the deployed PWA in a supported mobile browser.
2. Use the browser's install option, if available, or select **Add to Home Screen**.
3. Launch WAMemory from the home screen.
4. Copy messages from a messaging application and paste them into WAMemory.

For local development, serve the PWA from `localhost` or an HTTPS origin. Service workers are generally unavailable on ordinary insecure network origins.

## Platform limitations

WAMemory operates within browser and operating-system permissions:

- The mobile PWA cannot independently read conversations from the WhatsApp Android application.
- It cannot automatically access every contact's phone number or profile information.
- Sender and group metadata may require manual correction.
- Media must be selected manually in the mobile workflow.
- Desktop capture depends on the WhatsApp Web interface and browser extension APIs.
- Shield may not cover every WhatsApp element, browser overlay or third-party interface.
- Browser support may require separate builds and testing.

These are platform constraints; capabilities should not be assumed to work automatically where the underlying platform does not expose the required data.

## Technology

The implementation uses web and browser-extension technologies. Depending on the component and release, the repository may include:

- HTML, CSS and JavaScript.
- Browser Extension APIs.
- Progressive Web App manifest and service-worker functionality.
- Browser-based storage.
- Responsive user-interface components.

Refer to the package manifests and source files for exact dependencies, runtime requirements and build commands.

## Repository structure

The following is a conceptual layout for a repository containing all project components. Actual paths may differ by release.

```text
WAMemory/
├── website/
│   ├── index.html
│   └── assets/
├── extension/
│   ├── manifest.json
│   ├── background/
│   ├── content/
│   ├── dashboard/
│   └── assets/
├── pwa/
│   ├── index.html
│   ├── manifest.json
│   ├── service-worker.js
│   └── assets/
├── README.md
└── LICENSE
```

This tree is illustrative. Consult the checked-in files for the authoritative project structure.

## Development and contributions

Bug reports and technical contributions are welcome.

When reporting an issue, include:

- The affected component (extension, PWA, website or Shield).
- Browser and version.
- Operating system and device.
- Steps to reproduce the issue.
- Relevant console output or screenshots, with private information removed.

For code contributions:

1. Fork the repository.
2. Create a focused feature branch.
3. Keep changes scoped to the relevant component.
4. Test the affected workflows.
5. Submit a pull request describing the implementation and verification performed.

## License
Use as you want..

## Links

- Website: https://wampa.netlify.app
- Source code: this repository
- Bug reports and feature requests: GitHub Issues/ email: patelsvr123@gmail.com

---

**WAMemory — Keep important conversations accessible.**

