import { COMPANY } from "./company";
import type { ContactInput } from "./contact.functions";

export function formatEnquirySubject(data: Pick<ContactInput, "name" | "service">): string {
  return `New Enquiry from ${data.name}${data.service ? ` — ${data.service}` : ""}`;
}

export function formatEnquiryBody(data: ContactInput): string {
  return [
    `Name: ${data.name}`,
    `Email: ${data.email}`,
    `Company: ${data.company || "-"}`,
    `Phone: ${data.phone || "-"}`,
    `Service: ${data.service || "-"}`,
    `Budget: ${data.budget || "-"}`,
    "",
    "Message:",
    data.message,
  ].join("\n");
}

export function buildMailtoUrl(
  data: ContactInput,
  recipient: string = COMPANY.email,
): string {
  const subject = encodeURIComponent(formatEnquirySubject(data));
  const body = encodeURIComponent(formatEnquiryBody(data));
  return `mailto:${recipient}?subject=${subject}&body=${body}`;
}

export function buildGmailComposeUrl(
  data: ContactInput,
  recipient: string = COMPANY.email,
): string {
  const params = new URLSearchParams({
    view: "cm",
    fs: "1",
    to: recipient,
    su: formatEnquirySubject(data),
    body: formatEnquiryBody(data),
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}
