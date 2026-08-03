import './globals.css';
import { Providers } from './providers';

export const metadata = {
  title: 'Anna Modeling',
  description: 'A discreet, women-led recruitment agency representing exceptional companions across Germany.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="de" suppressHydrationWarning>
      <body className="bg-cream-50 text-coal-900 font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
