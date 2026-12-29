---
title: Build a website with AI and SantyCSS
short: Websites with AI
description: A prompt and a routine for getting a clean, working page from an AI assistant.
group: AI
order: 31
---
This works in any assistant that can read a file, and you don't need to set up a project.

## 1. Attach the reference

Download [santycss.context.md](../santycss.context.md) and attach it to the chat. Without it, expect about one class name in three to be made up. [We measured it.](ai-benchmark.html)

## 2. Ask for one page

Say what the page is for, list its sections, and give numbers where you care about them:

```text
Use the attached SantyCSS reference. Only use classes that follow it.

Write one HTML file for a bakery called Oakline. Load
https://cdn.jsdelivr.net/npm/santycss@{{version}}/dist/santy-next.min.css

Sections: navbar, hero with one button, three products, opening hours, footer.
- Products: one column on phones, three from 768px, 24px gap.
- Body text 16px, section headings 32px, 64px between sections.
- Use the button, card and navbar components.
- Real labels and alt text. No inline styles and no other framework.
```

Numbers help because they appear in the class names. You can read `gap-24` in the answer and know that it did what you asked.

## 3. Look at it

Save the file and open it. Check it at phone width, then use the Tab key to move through it.

Paste the HTML into the [playground](../playground.html) to edit it live. In the homepage editor, the CSS tab lists any class that doesn't exist.

## 4. Fix by naming the class

"Make the cards roomier" is a guess. "Change `padding-16` to `padding-24` on the product cards" is not. You can also make the edit yourself.

## 5. Publish

One HTML file and a CDN link can go on any host. For a smaller stylesheet, [build only the CSS you use](production.html).
