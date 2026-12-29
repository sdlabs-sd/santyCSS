Answer every task in the task list with an HTML fragment.

- A name in "quotes" in a task is an element: give it that name in a `data-t`
  attribute, e.g. `<div data-t="box" class="…">`. Only name the elements the task names.
- Style with the framework's classes only: no style attributes, no style or
  script elements, no other framework.
- Any class the framework's build step can produce is allowed.
- Add short sample content where an element would otherwise be empty.
- Write one JSON object, task id to HTML string, to the output file.
- Work from what you know plus the reference you were given, if any. Do not open
  any other file, search the web, run the framework, or test your answers.
