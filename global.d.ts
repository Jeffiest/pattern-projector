// Use type safe message keys with `next-intl`
type Messages = typeof import("./messages/en.json");
declare interface IntlMessages extends Messages {}

// File Handling API (lets the installed app open PDFs from the OS);
// not yet in TypeScript's DOM types.
interface Window {
  launchQueue: {
    setConsumer(consumer: (launchParams: any) => void): void;
  };
}
