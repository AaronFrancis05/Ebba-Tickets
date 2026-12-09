import { Bricolage_Grotesque, IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";

const display = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["600", "700"],
  display: "swap",
});

const sans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const mono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

export const metadata = {
  title: {
    default: "Ebba Tickets: event tickets that can't be copied",
    template: "%s · Ebba Tickets",
  },
  description:
    "Sell event tickets in Uganda. Buyers pay with MTN or Airtel mobile money, no account needed, and QR codes refresh every 30 seconds so screenshots don't get in.",
};

export const viewport = {
  themeColor: "#f7f8f7",
};

// Clerk components follow the same tokens as the rest of the app (DESIGN.md).
const clerkAppearance = {
  variables: {
    colorPrimary: "#0b5e52",
    colorText: "#151a18",
    colorTextSecondary: "#5f6964",
    colorBackground: "#ffffff",
    colorInputBackground: "#ffffff",
    colorInputText: "#151a18",
    colorDanger: "#b42318",
    colorSuccess: "#17803a",
    borderRadius: "6px",
    fontFamily: "var(--font-plex-sans), ui-sans-serif, system-ui, sans-serif",
    fontSize: "15px",
  },
  elements: {
    card: { boxShadow: "none", border: "1px solid #e3e7e5" },
    headerTitle: { fontFamily: "var(--font-bricolage)", fontWeight: 700 },
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body>
        <ClerkProvider appearance={clerkAppearance}>{children}</ClerkProvider>
      </body>
    </html>
  );
}
