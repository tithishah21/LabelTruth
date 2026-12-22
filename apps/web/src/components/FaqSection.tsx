import { Plus } from "lucide-react";

const FAQ_ITEMS = [
  {
    question: "What does LabelTruth check?",
    answer:
      "Every ingredient is checked against a database of 100+ sugar names, additives and their E/INS numbers, the 14 major allergens and ultra-processing markers. Anything it doesn't recognise is classified by AI and marked as such.",
  },
  {
    question: "How does reading a photo work?",
    answer:
      "Your photo is read by Google's Gemini AI, which copies out just the ingredient list. If that's unavailable, your browser reads it on the device instead. Either way you can correct the text before it's analyzed.",
  },
  {
    question: "How is it personalized?",
    answer:
      "Your saved allergies, health condition and diet are compared with every scan, including 'Contains' and 'May contain' statements. Your health profile is never sent to the AI.",
  },
  {
    question: "What does the concern score mean?",
    answer:
      "It adds up how many flagged ingredients a product has and how serious each one is, with extra weight when sugar is a main ingredient. Under 28 is low concern, 58 and above is high concern.",
  },
  {
    question: "Is this medical advice?",
    answer:
      "No. LabelTruth helps you understand labels. For medical or dietary decisions, talk to a qualified healthcare professional.",
  },
];

export function FaqSection() {
  return (
    <section className="section faq" id="faq" aria-labelledby="faq-title">
      <div className="faq__intro" data-reveal>
        <span className="eyebrow">Good to know</span>
        <h2 id="faq-title">FAQs</h2>
        <p className="muted">The short answers to what people ask most.</p>
      </div>

      <div className="faq__list">
        {FAQ_ITEMS.map((item) => (
          <details className="faq__item" key={item.question} data-reveal>
            <summary>
              <span>{item.question}</span>
              <Plus size={20} aria-hidden="true" />
            </summary>
            <p>{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
