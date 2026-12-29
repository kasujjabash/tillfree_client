import { createCn } from "cn/config";

/** Class merging that knows the type scale in globals.css; otherwise `text-meta text-success` would lose its size. */
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [{ text: ["page-title", "section-title", "card-title", "figure", "figure-sm", "body", "label", "meta", "overline"] }],
    },
  },
});
