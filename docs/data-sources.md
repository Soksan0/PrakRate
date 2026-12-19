# Data sources

| Source | How it is read | Shown as |
|---|---|---|
| Canadia Bank | `canadiabank.com.kh/exchange-rates`, cash and transfer columns | Ranked |
| ACLEDA Bank | `acledabank.com.kh` foreign exchange page, "Notes" and "Telegraphic transfer" tabs | Ranked |
| Foreign Trade Bank | `ftb.com.kh/products/foreign-exchange`; only USD/KHR is for cash | Ranked |
| KB Prasac Bank | `kbprasacbank.com.kh` foreign exchange page, note and transfer tabs | Ranked |
| Sacombank Cambodia | `sacombank.com.kh` exchange rate page; only USD has a cash rate | Ranked |
| NBC official rate | Frankfurter API (`api.frankfurter.dev/v2/rates?providers=NBC`) | Reference line, never ranked |
| Wing Bank | Not read: its terms of use don't allow copying rates automatically | Link to its page |
| MB Cambodia | Not read: the page shows the time you open it, not when the rate was set | Link to its page |
| Cambodian Public Bank | Not read: the page doesn't answer automatic requests | Link to its page |
| ABA, CIMB, Sathapana | Their pages refuse automatic requests | Listed as not included |
| Money changers | Hand-kept directory (`pipeline/static/changers.json`); they don't publish rates | Contacts and maps only |

Every rate keeps the time the bank says it set it and a link to the page it came from.
The site shows both next to the rate.
