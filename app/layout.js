import { Big_Shoulders, IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";

const display = Big_Shoulders({
  variable: "--font-big-shoulders",
  subsets: ["latin"],
  weight: ["700", "800"],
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
  themeColor: "#0f0e0c",
};

// Clerk components follow the same tokens as the rest of the app (DESIGN.md).
const clerkAppearance = {
  variables: {
    colorPrimary: "#c2410c",
    colorText: "#171512",
    colorTextSecondary: "#635d54",
    colorBackground: "#ffffff",
    colorInputBackground: "#ffffff",
    colorInputText: "#171512",
    colorDanger: "#b42318",
    colorSuccess: "#17803a",
    borderRadius: "6px",
    fontFamily: "var(--font-plex-sans), ui-sans-serif, system-ui, sans-serif",
    fontSize: "15px",
  },
  elements: {
    card: { boxShadow: "none", border: "1px solid #e4e0da" },
    headerTitle: { fontFamily: "var(--font-big-shoulders)", fontWeight: 800, textTransform: "uppercase" },
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        {/* Theme preview: ?theme=light or ?theme=dark is remembered for the visit's browser. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=new URLSearchParams(location.search).get("theme");if(t==="light"||t==="dark")localStorage.setItem("ebba-theme",t);if(localStorage.getItem("ebba-theme")==="light")document.documentElement.dataset.theme="light"}catch(e){}`,
          }}
        />
      </head>
      <body>
        <ClerkProvider appearance={clerkAppearance}>{children}</ClerkProvider>
      </body>
    </html>
  );
}
