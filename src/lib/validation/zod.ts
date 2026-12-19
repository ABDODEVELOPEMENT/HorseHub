import { z } from "zod";

// In the browser, Zod would try `new Function` to see if it may generate code. Our security policy
// forbids that, and browsers report every attempt. On the server the faster generated code stays on.
if (typeof window !== "undefined") z.config({ jitless: true });

export { z };
