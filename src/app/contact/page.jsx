import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ContactForm from "./contact-form";
import { ContactDoor } from "@/components/easter-egg";

export const metadata = {
  title: "Contact - WhutMovie",
  description: "Get in touch. I'd love to hear from you.",
};

export default function ContactPage() {
  return (
    <div className="max-w-xl mx-auto">
      <Card>
        <CardHeader className="text-center">
          <CardTitle as="h1" className="text-2xl">Contact Me</CardTitle>
          <CardDescription>
            Have a question, suggestion, or feedback? I&apos;d love to hear from you.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ContactForm />
          <ContactDoor />
        </CardContent>
      </Card>
    </div>
  );
}
