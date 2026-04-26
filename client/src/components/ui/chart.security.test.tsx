import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { ChartStyle } from "./chart";

describe("ChartStyle (security)", () => {
  it("does not allow style/selector injection via id, keys, or colors", () => {
    const html = renderToStaticMarkup(
      <ChartStyle
        id={'x"]{color:red}/*'}
        config={{
          ['k"}]}</style><script>alert(1)</script>']: {
            color: 'red;}</style><script>alert("x")</script>',
          },
          ok: { color: "#00ff00" },
        }}
      />
    );

    expect(html).not.toContain("<script");
    expect(html).not.toContain('alert("x")');
    expect(html).not.toContain("alert(1)");
    expect(html).not.toContain("</style><script");
    expect(html.match(/<\/style>/g)?.length ?? 0).toBe(1);
    expect(html).toContain("--color-ok: #00ff00;");
  });
});
