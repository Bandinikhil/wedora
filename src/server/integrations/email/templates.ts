import "server-only";

const messages = {
  invitation: {
    subject: "Your private Vivahly invitation",
    title: "You’re invited to help plan a wedding",
    body: "Sign in or create a Vivahly account with this email address to review your invitation.",
    action: "View invitation",
    expiry: "This invitation expires in 7 days. If you received a new invitation, use the newest link.",
  },
  verification: {
    subject: "Verify your Vivahly email",
    title: "Verify your email address",
    body: "Confirm your email to review your wedding invitation. You can then choose whether to join.",
    action: "Verify email",
    expiry: "This verification link expires in 30 minutes.",
  },
};

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function weddingEmail(kind: keyof typeof messages, url: string) {
  const { subject, title, body, action, expiry } = messages[kind];
  const link = escapeHtml(url);
  const footer = "If you weren’t expecting this email, you can safely ignore it.";
  return {
    subject,
    text: [title, body, url, expiry, footer].join("\n\n"),
    html: `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;background:#fbfaf5;color:#23372e;font:16px/1.55 Arial,sans-serif">
  <div style="padding:28px 16px">
    <div style="max-width:520px;margin:auto;background:#fff;border:1px solid #dedcd0;border-radius:16px">
      <div style="padding:20px 24px;background:#385c4d;border-bottom:3px solid #d4ad66;border-radius:16px 16px 0 0;color:#fff9eb;font: bold 26px Georgia,serif">Vivahly</div>
      <div style="padding:24px">
        <h1 style="margin:0;font: bold 28px/1.2 Georgia,serif">${title}</h1>
        <p>${body}</p>
        <a href="${link}" style="display:inline-block;background:#456b58;color:#fff;border-radius:8px;padding:12px 22px;text-decoration:none;font-weight:bold">${action}</a>
        <p style="font-size:14px;color:#586860">${expiry}</p>
        <p style="border-top:1px solid #dedcd0;padding-top:16px;font-size:13px;color:#586860">
          If the button doesn’t work, copy this link into your browser.<br>
          <a style="color:#456b58;word-break:break-all" href="${link}">${link}</a>
        </p>
        <p style="font-size:13px;color:#586860;margin-bottom:0">${footer}</p>
      </div>
    </div>
  </div>
</body></html>`,
  };
}
