# Lab 5 Reflection

## 1. Explain, in your own words and without jargon, what happens between clicking "Post" on the message wall and seeing the message appear.

When I click "Post," my browser takes the text I typed and sends it over to the local server running on my computer. The server checks that the message isn't empty, writes it into the database file on my hard drive so it won't disappear, and sends back a confirmation with the saved message and a timestamp. Once the browser gets that confirmation, it asks the server for the updated list of all messages and displays my new one at the top of the page.

## 2. Name one thing in your own app that runs in the browser but should not be trusted there. Why?

Right now, my Study-Time Estimator stores user data (like courses, study logs, and time estimates) and runs its calculations directly in the browser. You shouldn't trust that in the browser because anyone can open DevTools, edit their saved localStorage values, or mess with the page code to fake logged hours or break the data. Plus, if they clear their browser data or switch devices, everything is gone—so any data that actually matters needs to be validated and saved on a server and database instead.

## 3. What did the large site's teardown suggest about how big systems are assembled?

Tearing down Amazon's homepage showed that a big website isn't just one single app running on one server—it's a bunch of specialized services stitched together. Loading one page triggered 221 separate requests, and over 90% of them went to domains other than `www.amazon.com`, like separate systems just for images (`m.media-amazon.com`), search suggestions, analytics (`unagi.amazon.com`), and tracking pixels (`fls-na.amazon.com`). Big systems split those jobs up so different teams and servers can handle each piece independently.
