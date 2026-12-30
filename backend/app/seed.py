"""Sample data with dates relative to today, and the reset entry point.

Run `python -m app.seed --reset` (or `npm run seed`) to replace everything with the sample data.
"""

import sys
from datetime import date, datetime, timedelta

from sqlalchemy import insert
from sqlalchemy.engine import Connection

from . import clock
from .db import activities, contacts, create_tables, deals, drop_tables, make_engine, organizations
from .services.deals import STAGE_LABELS, STAGE_PROBABILITY

ORGANIZATIONS = [
    ("Ardent Energy", "Energy", "ardentenergy.example", "Regional utility modernising its field systems."),
    ("Harbor & Pine", "Hospitality", "harborandpine.example", "Boutique hotel group, four sites."),
    ("Tallis Dental", "Healthcare", "tallisdental.example", "Family dental practice with two clinics."),
    ("Northgate Logistics", "Logistics", "northgatelogistics.example", "Freight and warehousing, about 200 vehicles."),
    ("Brightwater Schools", "Education", "brightwaterschools.example", "Independent school trust, six schools."),
    ("Kestrel Foods", "Food & Beverage", "kestrelfoods.example", "Packaged foods manufacturer."),
    ("Meridian Clinics", "Healthcare", "meridianclinics.example", "Outpatient clinic network."),
    ("Cobalt Marine", "Marine", "cobaltmarine.example", "Boat servicing and harbour supplies."),
    ("Lumen Architects", "Architecture", "lumenarchitects.example", "Twelve-person architecture practice."),
    ("Fernhill Retail", "Retail", "fernhillretail.example", "Homewares retailer, online and six shops."),
    ("Quarry Lane Legal", "Legal", "quarrylanelegal.example", "Commercial law firm."),
    ("Saltmarsh Brewing", "Food & Beverage", "saltmarshbrewing.example", "Craft brewery with a tap room."),
]

# name, organization, job title, status
CONTACTS = [
    ("Dana Whitfield", "Ardent Energy", "Operations Director", "customer"),
    ("Tom Ellery", "Ardent Energy", "Head of Projects", "qualified"),
    ("Rosa Ibarra", "Ardent Energy", "Finance Analyst", "lead"),
    ("Marcus Hale", "Harbor & Pine", "Owner", "customer"),
    ("Elena Voss", "Harbor & Pine", "Marketing Manager", "customer"),
    ("Sam Tallis", "Tallis Dental", "Practice Owner", "customer"),
    ("Grace Okafor", "Tallis Dental", "Office Manager", "lead"),
    ("Priya Nair", "Northgate Logistics", "Procurement Lead", "qualified"),
    ("Jon Backstrom", "Northgate Logistics", "Fleet Manager", "lead"),
    ("Victor Lang", "Northgate Logistics", "Chief Executive", "lead"),
    ("Helen Marsh", "Brightwater Schools", "Head of IT", "customer"),
    ("Omar Rahman", "Brightwater Schools", "Business Manager", "qualified"),
    ("Anita Rowe", "Brightwater Schools", "Bursar", "qualified"),
    ("Lucy Brandt", "Kestrel Foods", "Finance Director", "customer"),
    ("Carlos Mejia", "Kestrel Foods", "Plant Manager", "customer"),
    ("Aisha Bello", "Meridian Clinics", "Medical Director", "customer"),
    ("Peter Lindqvist", "Meridian Clinics", "Operations Manager", "qualified"),
    ("Nina Castellan", "Cobalt Marine", "Managing Director", "lead"),
    ("Yusuf Demir", "Cobalt Marine", "Harbour Operations", "lead"),
    ("Iris Calder", "Lumen Architects", "Partner", "customer"),
    ("Ben Overton", "Lumen Architects", "Office Manager", "lead"),
    ("Kofi Mensah", "Fernhill Retail", "Buying Director", "qualified"),
    ("Rachel Tan", "Fernhill Retail", "E-commerce Lead", "customer"),
    ("Martin Sproule", "Quarry Lane Legal", "Managing Partner", "customer"),
    ("Fiona Keane", "Quarry Lane Legal", "Practice Manager", "lead"),
    ("Hugo Salter", "Saltmarsh Brewing", "Founder", "customer"),
    ("Mei Lin", "Saltmarsh Brewing", "Operations Lead", "qualified"),
    ("Tessa Raymond", None, "Freelance designer", "lead"),
    ("Andre Kowalski", None, "Consultant", "qualified"),
    ("Wren Hollis", None, "Independent contractor", "lead"),
]

# Won and lost: name, who, value in dollars, months back, day of month
CLOSED = [
    ("won", "Q4 expansion", "Dana Whitfield", 42000, 0, 9),
    ("won", "Hosting upgrade", "Marcus Hale", 12000, 0, 3),
    ("won", "Security audit", "Sam Tallis", 16000, 1, 14),
    ("won", "Classroom devices", "Helen Marsh", 38500, 1, 22),
    ("won", "Plant sensors", "Carlos Mejia", 27000, 2, 8),
    ("won", "Site survey system", "Iris Calder", 19500, 3, 17),
    ("won", "Loyalty platform", "Rachel Tan", 64000, 4, 11),
    ("won", "Patient portal", "Aisha Bello", 98000, 5, 20),
    ("lost", "Legacy migration", "Cobalt Marine", 28000, 1, 6),
    ("lost", "Rebrand", "Elena Voss", 15000, 2, 5),
    ("lost", "Case management", "Martin Sproule", 45000, 3, 19),
    ("lost", "Tap room POS", "Hugo Salter", 8500, 5, 12),
]

# Open: stage, name, who (contact or organization), value in dollars, close date in days from today, hand-set probability
OPEN = [
    ("new", "Website redesign", "Marcus Hale", 18000, 38, None),
    ("new", "Appointment reminders", "Grace Okafor", 9500, 52, None),
    ("new", "Fleet tracker pilot", "Victor Lang", 24000, -9, None),
    ("new", "Stock imaging", "Ben Overton", 3000, 30, None),
    ("new", "Press site refresh", "Fiona Keane", 6500, 66, None),
    ("new", "Cold chain audit", "Carlos Mejia", 12000, 74, None),
    ("new", "Spare parts catalogue", "Jon Backstrom", 4500, 88, None),
    ("qualified", "Fleet analytics", "Priya Nair", 56000, 58, None),
    ("qualified", "Onboarding suite", "Omar Rahman", 32000, 35, None),
    ("qualified", "Support retainer", "Lucy Brandt", 14500, -5, None),
    ("qualified", "Buyer portal", "Kofi Mensah", 41000, 47, None),
    ("qualified", "Brewery ERP link", "Mei Lin", 19500, 61, None),
    ("qualified", "Yard telemetry", "Yusuf Demir", 22000, 80, 35),
    ("qualified", "Scheduling app", "Sam Tallis", 15000, 42, None),
    ("proposal", "Platform rollout", "Tom Ellery", 120000, 66, None),
    ("proposal", "Training package", "Helen Marsh", 21000, 26, None),
    ("proposal", "Data migration", "Peter Lindqvist", 47500, 33, None),
    ("proposal", "Design review tool", "Iris Calder", 7800, 20, None),
    ("proposal", "Document automation", "Martin Sproule", 33000, -3, None),
    ("negotiation", "Multi-site contract", "Aisha Bello", 88000, 19, None),
    ("negotiation", "Renewal 2027", "Lucy Brandt", 36000, -2, None),
    ("negotiation", "Storefront rebuild", "Rachel Tan", 52000, 44, None),
    ("negotiation", "Energy dashboard", "Dana Whitfield", 71000, 28, 65),
]

# Activities: type, text, target, days ago, hour, follow-up in days from today, done
# A target is a contact name, or "deal:<name>".
ACTIVITIES = [
    ("call", "Call about scope and timeline", "deal:Platform rollout", 1, 14, 5, False),
    ("note", "Budget approved for Q1", "deal:Onboarding suite", 9, 11, None, False),
    ("email", "Sent pricing sheet", "deal:Scheduling app", 11, 16, None, False),
    ("call", "Intro call, interested in a pilot", "Priya Nair", 20, 10, None, False),
    ("email", "Sent revised quote", "deal:Renewal 2027", 12, 9, -2, False),
    ("call", "Left a voicemail, asked for a call back", "Priya Nair", 6, 15, -4, False),
    ("email", "Sent contract draft for review", "deal:Multi-site contract", 4, 13, 0, False),
    ("note", "Wants a demo for the finance team", "deal:Onboarding suite", 3, 10, 2, False),
    ("call", "Check in on rollout dates", "Tom Ellery", 2, 17, 9, False),
    ("email", "Asked for a reference customer", "deal:Storefront rebuild", 5, 12, 13, False),
    ("note", "Prefers a phone call to email", "Hugo Salter", 40, 9, None, False),
    ("call", "Annual check-in, happy with the service", "Dana Whitfield", 8, 15, None, False),
    ("email", "Sent the case study", "Kofi Mensah", 14, 11, None, False),
    ("note", "Met at the trade show, wants a quote", "Victor Lang", 25, 13, -10, False),
    ("call", "Walked through the data migration plan", "deal:Data migration", 2, 9, None, False),
    ("email", "Confirmed the kickoff date", "deal:Hosting upgrade", 21, 10, None, False),
    ("note", "Signed. Invoice goes out on the 1st", "deal:Q4 expansion", 10, 16, 3, True),
    ("call", "Thanked them and asked for feedback", "Helen Marsh", 30, 14, 10, True),
    ("email", "Sent onboarding checklist", "deal:Classroom devices", 35, 9, None, False),
    ("call", "Discussed pricing for the extra sites", "Aisha Bello", 7, 11, None, False),
    ("note", "Concerned about the timeline", "deal:Document automation", 13, 15, None, False),
    ("email", "Followed up on the proposal", "deal:Document automation", 9, 10, 7, True),
    ("call", "Cold call, asked to try again in spring", "Wren Hollis", 33, 11, None, False),
    ("note", "Freelancer, works on short projects", "Tessa Raymond", 18, 12, None, False),
    ("email", "Sent an intro and two sample projects", "Tessa Raymond", 16, 10, None, False),
    ("call", "Discovery call", "Andre Kowalski", 5, 16, None, False),
    ("note", "Wants a single invoice for all clinics", "deal:Multi-site contract", 15, 14, None, False),
    ("email", "Sent the security questionnaire", "deal:Patient portal", 150, 10, None, False),
    ("call", "Closing call. Verbal yes", "deal:Patient portal", 140, 15, None, False),
    ("note", "Went with a competitor on price", "deal:Case management", 80, 11, None, False),
    ("email", "Asked what would change their mind", "Martin Sproule", 82, 9, None, False),
    ("call", "Reviewed the dashboard mockups", "deal:Energy dashboard", 3, 11, None, False),
    ("note", "Needs sign-off from the board", "deal:Energy dashboard", 6, 9, None, False),
    ("email", "Sent the loyalty platform proposal", "Rachel Tan", 125, 13, None, False),
    ("call", "Kickoff call with the team", "deal:Plant sensors", 55, 10, None, False),
    ("note", "Plant manager wants weekly updates", "Carlos Mejia", 50, 14, None, True),
    ("email", "Shared the training schedule", "deal:Training package", 4, 15, None, False),
    ("call", "Asked about a second location", "Sam Tallis", 28, 12, None, False),
    ("note", "Interested in the fleet analytics add-on", "Jon Backstrom", 7, 16, None, False),
    ("email", "Booked a demo for next week", "Mei Lin", 2, 10, None, False),
    ("call", "Discussed reporting needs", "Iris Calder", 22, 11, None, False),
    ("note", "Prefers quarterly billing", "Lucy Brandt", 45, 9, None, False),
    ("email", "Sent a reminder about the renewal", "Lucy Brandt", 1, 8, None, False),
]

# Moves between open stages that show up as stage changes: deal, from, to, days ago
MOVES = [
    ("Platform rollout", "qualified", "proposal", 12),
    ("Multi-site contract", "proposal", "negotiation", 7),
    ("Data migration", "qualified", "proposal", 4),
    ("Energy dashboard", "proposal", "negotiation", 16),
    ("Fleet analytics", "new", "qualified", 10),
]


def _at(day: date, hour: int = 10) -> datetime:
    return datetime(day.year, day.month, day.day, hour, 0, 0)


def _month_start(today: date, months_back: int) -> date:
    y, m = today.year, today.month - months_back
    while m <= 0:
        y, m = y - 1, m + 12
    return date(y, m, 1)


def seed(conn: Connection, today: date | None = None) -> None:
    today = today or clock.today()
    now = datetime(today.year, today.month, today.day, 9, 0, 0)

    org_ids = {}
    for name, industry, site, notes in ORGANIZATIONS:
        res = conn.execute(
            insert(organizations)
            .values(name=name, industry=industry, website=site, notes=notes, created_at=now, updated_at=now)
            .returning(organizations.c.id)
        )
        org_ids[name] = res.scalar_one()

    contact_ids, contact_org = {}, {}
    for name, org, title, status in CONTACTS:
        slug = name.lower().replace(" ", ".")
        domain = next((o[2] for o in ORGANIZATIONS if o[0] == org), "mail.example")
        res = conn.execute(
            insert(contacts)
            .values(
                name=name,
                email=f"{slug}@{domain}",
                phone=f"555-01{len(contact_ids) + 10:02d}",
                job_title=title,
                organization_id=org_ids.get(org),
                status=status,
                created_at=now,
                updated_at=now,
            )
            .returning(contacts.c.id)
        )
        contact_ids[name] = res.scalar_one()
        contact_org[name] = org

    positions: dict[str, int] = {}
    deal_ids: dict[str, int] = {}

    def add_deal(name, who, stage, value, close: date, probability=None):
        if who in contact_ids:
            contact_id, org = contact_ids[who], contact_org[who]
        else:
            contact_id, org = None, who
        res = conn.execute(
            insert(deals)
            .values(
                name=name,
                organization_id=org_ids[org],
                contact_id=contact_id,
                stage=stage,
                value_cents=value * 100,
                probability=STAGE_PROBABILITY[stage] if probability is None else probability,
                close_date=close,
                position=positions.get(stage, 0),
                created_at=now,
                updated_at=now,
            )
            .returning(deals.c.id)
        )
        positions[stage] = positions.get(stage, 0) + 1
        deal_ids[name] = res.scalar_one()

    def add_activity(kind, text, when: datetime, contact=None, deal=None, follow_up=None, done=False):
        conn.execute(
            insert(activities).values(
                type=kind,
                description=text,
                occurred_at=when,
                contact_id=contact,
                deal_id=deal,
                follow_up_date=follow_up,
                done=done,
                created_at=when,
                updated_at=when,
            )
        )

    for stage, name, who, value, offset, probability in OPEN:
        add_deal(name, who, stage, value, today + timedelta(days=offset), probability)

    for stage, name, who, value, months_back, day in CLOSED:
        closes = _month_start(today, months_back) + timedelta(days=day - 1)
        if closes > today:
            closes = today - timedelta(days=1 if today.day > 1 else 0)
        add_deal(name, who, stage, value, closes)
        previous = "negotiation" if stage == "won" else "proposal"
        add_activity(
            "stage_change",
            f"Moved from {STAGE_LABELS[previous]} to {STAGE_LABELS[stage]}",
            min(_at(closes, 15), clock.now()),
            deal=deal_ids[name],
        )

    for name, old, new, days_ago in MOVES:
        add_activity(
            "stage_change",
            f"Moved from {STAGE_LABELS[old]} to {STAGE_LABELS[new]}",
            _at(today - timedelta(days=days_ago), 9),
            deal=deal_ids[name],
        )

    for kind, text, target, days_ago, hour, follow, done in ACTIVITIES:
        when = _at(today - timedelta(days=days_ago), hour)
        if target.startswith("deal:"):
            contact, deal = None, deal_ids[target[5:]]
        else:
            contact, deal = contact_ids[target], None
        add_activity(
            kind,
            text,
            when,
            contact=contact,
            deal=deal,
            follow_up=None if follow is None else today + timedelta(days=follow),
            done=done,
        )


def reset(engine) -> None:
    drop_tables(engine)
    create_tables(engine)
    with engine.begin() as conn:
        seed(conn)


if __name__ == "__main__":
    if "--reset" not in sys.argv:
        print("Use --reset to replace all data with the sample data.")
        sys.exit(1)
    engine = make_engine()
    reset(engine)
    engine.dispose()
    print("Sample data restored.")
