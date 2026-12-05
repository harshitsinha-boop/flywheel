"""Writes mock-mode AI fixtures (recorded-style) for outreach / coach / weekly_review.
Replace with real recordings via `npm run ai:record` at the keys step."""
import json
from pathlib import Path
OUT = Path(__file__).resolve().parent.parent / "fixtures" / "ai"
SRC = {
 "organic_search": ("found us while searching for a place to sell online", "dhoondte hue humein dekha"),
 "paid_search": ("clicked through from one of our search ads", "humare search ad par click kiya"),
 "social": ("reached out after seeing us on social media", "social media par humein dekha"),
 "unknown": ("showed interest in selling with us", "humare saath bechne mein interest dikhaya"),
 "direct_traffic": ("came straight to our site to learn about selling", "seedha humari site par aaye"),
 "email": ("replied to one of our emails about selling with us", "humare email par jawab diya"),
 "referral": ("were referred to us by someone in the seller community", "kisi ki recommendation par aaye"),
 "other": ("showed interest in becoming a seller", "seller banne mein interest dikhaya"),
 "display": ("tapped on one of our banner ads about selling online", "humare banner ad par tap kiya"),
 "other_publicities": ("heard about us through one of our campaigns", "humare campaign se humein jaana"),
}
o = {"task": "outreach", "responses": {}}
for k, (en, hi) in SRC.items():
    o["responses"][f"{k}:en"] = {
     "whatsapp": f"Hi! You {en}. We help new sellers get their catalogue live and make a first sale quickly. Want a 20-minute onboarding call this week?",
     "email_subject": "Let's get your first sale live",
     "email_body": f"Hello,\n\nYou {en}, and we'd love to help you get started. Our onboarding team walks new sellers through setting up a catalogue, checking pricing and preparing for the first order. A short call is the quickest way to see if we're a fit. Use the link below to pick a time that suits you.\n\nWarm regards,\nPartnerships team",
     "followup_d3": "Hi again! Just checking in, happy to answer any questions about listing your products. A quick call can sort most of it out.",
     "followup_d7": "Last nudge from us: if selling online is still on your list, we can help you set up in one short call. Reply anytime."}
    o["responses"][f"{k}:hi"] = {
     "whatsapp": f"Namaste! Aapne {hi}. Hum naye sellers ko catalogue live karne aur pehli sale tak pahunchne mein help karte hain. Is hafte 20 minute ki onboarding call rakhein?",
     "email_subject": "Chaliye aapki pehli sale live karein",
     "email_body": f"Namaste,\n\nAapne {hi}, aur hum aapki madad karna chahenge. Hamari onboarding team catalogue banane, pricing check karne aur pehle order ki taiyari mein guide karti hai. Neeche diye link se apna time chun lijiye.\n\nDhanyavaad,\nPartnerships team",
     "followup_d3": "Namaste, bas check kar rahe the. Products list karne mein koi sawaal ho to batayein, ek chhoti call se kaam ho jayega.",
     "followup_d7": "Aakhri yaad dilana: agar online bechna abhi bhi plan mein hai, to ek chhoti call mein hum setup kara denge. Kabhi bhi reply karein."}
o["responses"]["default"] = o["responses"]["organic_search:en"]
(OUT / "outreach.json").write_text(json.dumps(o, indent=1, ensure_ascii=False))

TH = {
 "late delivery": ("buyers mention slow dispatch", "dispatch time kam karein: order aate hi pack karein", "Buyers have mentioned slow dispatch. Packing within 24 hours of an order usually helps."),
 "wrong or missing item": ("buyers received wrong or incomplete items", "listing aur stock check karein", "Buyers have mentioned wrong or missing items. A quick listing and stock check can prevent this."),
 "damaged or defective": ("buyers report damaged goods", "packaging sudharein", "Buyers have mentioned damaged items. Stronger packaging is an easy fix we can help with."),
 "great packaging / quality": ("buyers praise your packaging", "isi quality ko highlight karein", "Buyers like your packaging and quality. Let's make that visible in your listings."),
 "fast and as described": ("buyers praise fast delivery", "listings badhayein", "Buyers like fast delivery. Adding more products is the next step to grow."),
 "seller never replied": ("buyers struggled to reach you", "messages ka jawab dein", "Buyers have struggled to reach sellers. Replying within a day helps trust."),
 "none": ("no buyer feedback yet", "catalogue aur pricing check karein", "Let's get your catalogue and pricing ready for the first order."),
}
c = {"task": "coach", "responses": {}}
for k, (focus, hif, line) in TH.items():
    c["responses"][f"{k}:en"] = {
     "day3": {"focus": "Catalogue check", "message": f"Hi! {line} Want a quick call to review your catalogue?"},
     "day7": {"focus": "Pricing and first order", "message": "Checking in: have you had a chance to review pricing? We can compare against similar sellers on a short training call."},
     "day14": {"focus": "Training call", "message": "It's been two weeks. Let's book a training call so your first order isn't far away."},
     "escalate_to_sr": k != "great packaging / quality" and k != "fast and as described", "escalation_reason": f"Partner has no recent orders and {focus}."}
    c["responses"][f"{k}:hi"] = {
     "day3": {"focus": "Catalogue check", "message": f"Namaste! {hif.capitalize()}. Ek chhoti call mein catalogue dekh lein?"},
     "day7": {"focus": "Pricing", "message": "Pricing check ho gayi? Training call mein hum similar sellers se compare kar sakte hain."},
     "day14": {"focus": "Training call", "message": "Do hafte ho gaye. Training call book karein taaki pehla order jaldi aaye."},
     "escalate_to_sr": True, "escalation_reason": f"No recent orders; {focus}."}
c["responses"]["default"] = c["responses"]["none:en"]
(OUT / "coach.json").write_text(json.dumps(c, indent=1, ensure_ascii=False))

w = {"task": "weekly_review", "responses": {"default": {
 "headline": "Activation, not acquisition, is the constraint: most signed partners never make a first sale.",
 "highlights": ["Funnel: roughly 1 in 10 MQLs signs, and fewer than half of signed partners sell within 90 days.", "Sources: organic and paid search bring volume; check which origins sign and activate best.", "Reps: activation rates differ by rep and lead type, so routing matters."],
 "decisions": ["Put a day-3 onboarding call in front of every new partner.", "Route offline and industry leads to the reps with the best activation record.", "Review Dormant partners weekly and decide which to rescue or close."]}}}
(OUT / "weekly_review.json").write_text(json.dumps(w, indent=1, ensure_ascii=False))
