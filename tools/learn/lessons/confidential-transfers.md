title: Confidential Transfers on the XRP Ledger, Explained
description: How Confidential Transfers would hide token amounts and balances on the XRP Ledger while every payment still gets checked. Explained for beginners.
h1: Confidential Transfers: keeping amounts private
updated: 2026-12-05
hero: hero-confidential
card: Everyone sees who paid whom. Only the people involved see how much.
short: Confidential Transfers are a feature being voted on for the XRP Ledger. They hide how much a token payment is for, and how much each person holds. Who paid whom stays public. The ledger still checks every payment with math that proves it adds up, without seeing the numbers.
---
## Where we left off

Every lesson so far has said the same thing in one way or another. Anyone can look. In [Lesson 7](/learn/xrp-ledger-loans/), every loan payment was there for the whole world to check.

That openness is why people can trust the ledger. But think about what it means for you. If your paycheck came as a token, anyone who knew your account could see what you earn. A business paying its suppliers would show its costs to every competitor.

This lesson is about a fix for that. It's called Confidential Transfers, and it works for MPTs, the newer kind of token from [Lesson 4](/learn/tokens-on-the-xrp-ledger/).

## Who can see what

Here's one payment. Alice pays Bob 250 dollar tokens. Switch the token between regular and confidential, then look at it through different people's eyes.

::: ct-eyes

The names on both ends never go dark. Confidential Transfers hide the amount and the balances, not the people.

## How can the ledger check a number it can't see?

This is the clever part. On the XRP Ledger, every server checks every payment. So how do they make sure Alice isn't sending money she doesn't have, if they can't see her balance?

Alice's wallet adds a proof to the payment. It's a small bundle of math that proves the payment is honest without giving away the numbers. It's a bit like proving you're over 21 without showing anyone your birthday.

Try to sneak a bad payment past the checker.

::: ct-proof

If any check fails, the ledger turns the payment away. Nobody had to open the amount to catch it.

## Follow a private payment

Tokens don't start out private. Each person moves some in, pays with them, and can move them back out. Step through it and watch what everyone else can see at each stop.

::: ct-trip

Notice the inbox. Money people send you lands there first, and you move it into your balance yourself. That keeps a payment coming in from breaking the proof for a payment you're sending out at the same moment.

## The rules still apply

Hiding amounts doesn't take power away from the company that made the token. It can still lock an account. It can still pull a person's private balance back, the same way it can for regular tokens.

The token's maker always holds its own locked copy of every balance, so it can read them. It can also name an auditor, someone like a regulator who gets their own copy. That part is optional.

And everyone can still see the total. The ledger keeps a public count of how many tokens exist and how many of those sit in private balances. That's how anyone can check that nobody made tokens out of thin air.

## What it can't do

Private amounts only work for straight payments from one account to another. Trading on the ledger's built-in exchange, escrows and checks all stay public.

A token can only use it if its maker switched it on, and that switch can never be turned off. The token also can't charge a fee on each transfer.

One more honest limit: the math used to lock the amounts isn't built to hold up against future quantum computers. The official docs say so plainly.

## See it for yourself

Confidential Transfers aren't on the live ledger yet. Like every new feature, they need 80% of the trusted validators to vote yes for two weeks. Here's where the vote stands, live from the ledger.

::: live-confidential

Tokens that already exist need the second feature too before their makers can switch privacy on. If you want a refresher on how the vote works, it's all in [Lesson 5](/learn/xrp-ledger-amendments/).

## Common questions

?? Does this make the XRP Ledger anonymous?
No. Who sent a payment, who got it and what kind of transaction it was all stay public. Only the amounts and balances are hidden.

?? Does it work with XRP?
No. It's built for MPTs, a kind of token that people and companies make on the ledger. XRP payments stay fully public.

?? Who can see my private balance?
You, the company that made the token, and an auditor if the token has one. Everyone else sees scrambled numbers.

?? If nobody can see the amounts, how does anyone know the payment is honest?
Every payment carries a proof. The servers check it before they accept the payment. It shows you had enough and that the amount isn't below zero.

?? What's the inbox for?
Payments sent to you land in your inbox. You move them into your spending balance before you can use them. That way money coming in never breaks a payment you're in the middle of sending.

?? Can the token's maker still freeze or take back tokens?
Yes. It can lock an account and pull back a private balance, just like with regular tokens.

?? Is anything about my money still public?
Yes. Whenever you move tokens into or out of your private balance, that amount is public. So is the total number of tokens held privately across everyone.

?? When will this be live?
Only after the vote passes and holds for two weeks. The box above shows the latest count.

## Words used in this lesson

- **Confidential Transfer:** a token payment where the amount is locked so only the people involved can read it.
- **MPT (Multi-Purpose Token):** the newer, simpler kind of token on the XRP Ledger.
- **Encrypted:** scrambled with a key, so only someone with the matching key can read it.
- **Proof:** a bundle of math sent with a payment that shows it follows the rules without showing the numbers.
- **Inbox:** where private payments to you wait until you move them into your balance.
- **Issuer:** the company or person that makes a token.
- **Auditor:** someone the issuer names, such as a regulator, who can read the private balances.
- **Clawback:** when the issuer pulls tokens back out of someone's account.

## Sources

- [Confidential Transfers](https://xrpl.org/docs/concepts/tokens/fungible-tokens/confidential-transfers) (what's hidden and what's public, the inbox, auditors, clawback, limits, total supply, quantum note), xrpl.org
- [ConfidentialMPTSend](https://xrpl.org/docs/references/protocol/transactions/types/confidentialmptsend) (the proof checks on every private payment), xrpl.org
- [ConfidentialMPTConvert](https://xrpl.org/docs/references/protocol/transactions/types/confidentialmptconvert) and [ConfidentialMPTConvertBack](https://xrpl.org/docs/references/protocol/transactions/types/confidentialmptconvertback) (moving tokens in and out of private), xrpl.org
- [ConfidentialMPTMergeInbox](https://xrpl.org/docs/references/protocol/transactions/types/confidentialmptmergeinbox) (moving the inbox into your balance), xrpl.org
- [Multi-Purpose Tokens](https://xrpl.org/docs/concepts/tokens/fungible-tokens/multi-purpose-tokens) (the kind of token this works with), xrpl.org
- [Known Amendments](https://xrpl.org/resources/known-amendments) (ConfidentialTransfer and DynamicMPT in voting), xrpl.org
- The live vote count comes from public amendment data. The payment in the try-its is pretend.
