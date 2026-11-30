title: XRP Ledger Lending Protocol, Part 2: Loans
description: How a loan works on the XRP Ledger: who signs, what the payment schedule looks like, where the interest goes, and what happens when a borrower stops paying.
h1: Loans: how borrowing works on the XRP Ledger
updated: 2026-12-01
hero: hero-loan
card: Both sides sign. Every payment is on the ledger. Anyone can check.
short: A loan on the XRP Ledger is paid out of a vault. The borrower and the broker both sign it, and the terms are locked. Payments follow a fixed schedule. If the borrower stops paying, the broker can declare a default and the loss is shared.
---
## Where we left off

In [Lesson 6](/learn/xrp-ledger-lending-protocol/) you saw the vault, the shared pool every loan comes from. This lesson follows the money out of the vault to a borrower and back again.

With a bank loan, you sign papers and the bank keeps the records. On the XRP Ledger, the loan itself lives on the ledger. The amount, the rate, every payment and every missed payment are there for anyone to see.

## Who's who

::: loan-roles

## How a loan gets made

First the borrower and the loan broker agree on the terms. That part happens off the ledger. The broker checks the borrower out, a lot like a bank would, because nobody puts up a house or a car to back these loans.

Then the loan goes on the ledger. Making a loan is one of the XRP Ledger's own built-in transactions. It isn't an app or a contract someone wrote on top. And the ledger only takes it with both signatures on it.

::: loan-sign

Once it's in, the terms are locked. The broker can't raise the rate later, and the borrower can't change the schedule.

## Try it: pay back a loan

Below is a pretend loan of 1,200 dollar tokens at 10% a year, paid back in 12 monthly payments. Pay on time, pay late, or stop paying and see what happens.

::: loan-life

Notice how each on-time payment pays less interest than the one before. That's because interest is charged on what's still owed, and that keeps shrinking.

## Where each payment goes

Every payment is split up the moment it lands. Drag through the year and watch the interest shrink.

::: loan-split

Nobody decides the split after the fact. It comes from the terms both sides signed.

## Earning from a vault

Here's the part that matters to the people and companies with money in the vault. The interest borrowers pay goes back to them, minus the broker's cut. It works like the interest on a savings account, a steady yield on money that would otherwise sit still.

::: loan-yield

That yield isn't promised. It only comes from money that's actually lent out, and a loan that goes bad takes some of it back. There's no government insurance behind it either.

## Paying early or paying extra

A borrower can pay the whole loan off early. The terms can include a fee for that, agreed up front.

Paying extra on a normal payment only works if the loan was set up to allow it. If it wasn't, the ledger just takes the regular payment and ignores the rest.

## When payments stop

A missed payment doesn't turn into a default overnight. Drag the clock to see what each side can do as the days go by.

::: loan-clock

When a loan goes bad, the broker's own cushion takes the first hit, the first-loss capital from Lesson 6. It only covers part of the loss. The rest comes out of the vault, so every depositor's shares are worth a little less.

## See it for yourself

Lending only works once the vote switches it on. Here's where each vote stands, live from the ledger.

::: live-lending

If support holds above 80% for two weeks, vaults switch on first and loans a couple of days later. If it slips, the clock starts over, just like in [Lesson 5](/learn/xrp-ledger-amendments/).

## Common questions

?? Can the lender take my car or house if I don't pay?
No. These loans have no collateral, so there's nothing on the ledger to seize. The broker takes that risk when it picks borrowers.

?? Can the broker change my interest rate later?
No. Both sides signed the terms, and the ledger holds them to it. The broker can only mark the loan as shaky or declare it in default.

?? Is earning from a vault guaranteed?
No. Depositors earn only what borrowers actually pay. If loans go bad and the broker's cushion runs out, depositors take the loss.

?? Who can see my loan?
Anyone. The ledger shows the amount, the schedule and every payment, tied to your account. It doesn't show your name, but the broker knows who you are.

?? What if I can't make a payment on time?
You can still pay late, with a late fee and extra interest that were set in the terms. After the grace period runs out, the broker is allowed to declare the loan in default.

?? Does a loan cost me any XRP?
A little. Each loan sets aside a small amount of the borrower's XRP, called a reserve, for as long as the loan exists. You get it back when the loan is gone.

?? What if the dollar token's issuer freezes my account?
You still owe the money. A frozen account can't make payments, but the loan doesn't go away.

?? When can I take out a loan?
Not yet on the live ledger. Loans switch on only after the lending vote passes. The box above shows the latest count.

## Words used in this lesson

- **Loan:** money paid out of a vault to a borrower, to be paid back on a fixed schedule.
- **Principal:** the amount borrowed, not counting interest or fees.
- **Interest rate:** the yearly cost of borrowing, as a percent of what's still owed.
- **Payment schedule:** how often payments are due and how many there are.
- **Grace period:** extra time after a missed due date before the loan can be declared in default.
- **Impaired:** marked by the broker as likely to go bad. The vault counts the possible loss right away.
- **Default:** when the broker declares a loan won't be paid back. The loss is written off.
- **Management fee:** the broker's cut of the interest borrowers pay.
- **Yield:** what your money earns over a year, shown as a percent of what you put in.

## Sources

- [Lending Protocol](https://xrpl.org/docs/concepts/tokens/lending-protocol) (who's who, no collateral, payments, impairment, default, first-loss capital, fees), xrpl.org
- [LoanSet](https://xrpl.org/docs/references/protocol/transactions/types/loanset) (the built-in loan transaction, both sides sign, the loan terms, grace period limits), xrpl.org
- [LoanPay](https://xrpl.org/docs/references/protocol/transactions/types/loanpay) (on-time, late, early and extra payments), xrpl.org
- [LoanManage](https://xrpl.org/docs/references/protocol/transactions/types/loanmanage) (impaired, not impaired, default), xrpl.org
- [Loan](https://xrpl.org/docs/references/protocol/ledger-data/ledger-entry-types/loan) (what the ledger records, the borrower's reserve), xrpl.org
- The pretend loan uses the standard way to split a loan into equal payments. Real loans set their own numbers.
