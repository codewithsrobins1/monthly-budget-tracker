import type { Metadata } from "next";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import expensesDesktop from "./screenshots/expenses-desktop.png";
import expensesMobile from "./screenshots/expenses-mobile.png";
import funMoneyMobile from "./screenshots/fun-money-mobile.png";
import homeDesktop from "./screenshots/home-desktop.png";
import homeMobile from "./screenshots/home-mobile.png";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Budget Tracker | Bills, spending, and balances",
  description: "Track bills, daily spending, and account balances in one place with Budget Tracker.",
};

type ShowcaseProps = {
  id: string;
  title: string;
  description: string;
  image: StaticImageData;
  mobileImage?: StaticImageData;
  alt: string;
  eager?: boolean;
  children?: ReactNode;
};

const Showcase = ({
  id,
  title,
  description,
  image,
  mobileImage,
  alt,
  eager,
  children,
}: ShowcaseProps) => (
  <section className={styles.row} aria-labelledby={id}>
    <div className={styles.copy}>
      <h2 id={id}>{title}</h2>
      <p>{description}</p>
      {children}
    </div>
    <figure className={styles.screenPanel}>
      <picture className={mobileImage ? styles.screen : styles.phoneScreen}>
        {mobileImage && (
          <source
            media="(width < 48rem)"
            srcSet={mobileImage.src}
            width={mobileImage.width}
            height={mobileImage.height}
          />
        )}
        <Image
          src={image}
          alt={alt}
          unoptimized
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : undefined}
        />
      </picture>
    </figure>
  </section>
);

const MarketingPage = () => (
  <div className={styles.page}>
    <div className={styles.container}>
      <header className={styles.masthead}>
        <h1>Budget Tracker</h1>
      </header>

      <main className={styles.story}>
        <Showcase
          id="overview-title"
          title="Know where your money goes."
          description="Track bills, daily spending, and account balances in one place."
          image={homeDesktop}
          mobileImage={homeMobile}
          alt="The Home dashboard showing a fictional net worth of $32,193, an assets and debt chart, and a spending summary."
          eager
        >
          <Link className={styles.action} href="/" prefetch={false}>Explore the app</Link>
        </Showcase>

        <Showcase
          id="bills-title"
          title="Stay on top of bills"
          description="See what’s paid, what’s due, and how much you’ve spent this month."
          image={expensesDesktop}
          mobileImage={expensesMobile}
          alt="The Expenses page with sample monthly income and a list of fixed bills, with Rent marked paid."
        />

        <Showcase
          id="fun-money-title"
          title="Make room for fun"
          description="Set a monthly budget, log spending, and see what’s left."
          image={funMoneyMobile}
          alt="The Fun Money calendar with a sample monthly budget of $300 and $144 left to spend."
        />
      </main>

      <footer className={styles.copyright}>
        <small>© 2026 Budget Tracker</small>
      </footer>
    </div>
  </div>
);

export default MarketingPage;
