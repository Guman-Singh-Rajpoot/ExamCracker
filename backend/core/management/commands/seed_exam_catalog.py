"""Idempotent management command to seed the full ExamCracker examination catalog and syllabi."""
from django.core.management.base import BaseCommand
from django.utils.text import slugify

from core.models import DifficultyLevel, Examination, QuestionType, Subject, Topic

EXAM_CATALOG = [
    # UPSC
    ("UPSC Civil Services (IAS)", "UPSC_CSE", "upsc", "UPSC", "https://upsc.gov.in/", "Civil Services Examination for IAS, IPS, IFS and Central Services."),
    ("UPSC Indian Forest Service", "UPSC_IFOS", "upsc", "UPSC", "https://upsc.gov.in/", "Indian Forest Service Examination."),
    ("UPSC CDS", "UPSC_CDS", "upsc", "UPSC", "https://upsc.gov.in/", "Combined Defence Services Examination."),
    ("UPSC CAPF", "UPSC_CAPF", "upsc", "UPSC", "https://upsc.gov.in/", "Central Armed Police Forces (Assistant Commandants) Examination."),
    ("UPSC NDA", "UPSC_NDA", "upsc", "UPSC", "https://upsc.gov.in/", "National Defence Academy & Naval Academy Examination."),
    ("UPSC Engineering Services", "UPSC_ESE", "upsc", "UPSC", "https://upsc.gov.in/", "Engineering Services Examination (IES)."),
    ("UPSC CMS", "UPSC_CMS", "upsc", "UPSC", "https://upsc.gov.in/", "Combined Medical Services Examination."),
    # SSC
    ("SSC CGL", "SSC_CGL", "ssc", "SSC", "https://ssc.gov.in/", "Combined Graduate Level Examination."),
    ("SSC CHSL", "SSC_CHSL", "ssc", "SSC", "https://ssc.gov.in/", "Combined Higher Secondary Level Examination."),
    ("SSC MTS", "SSC_MTS", "ssc", "SSC", "https://ssc.gov.in/", "Multi Tasking (Non-Technical) Staff Examination."),
    ("SSC GD Constable", "SSC_GD", "ssc", "SSC", "https://ssc.gov.in/", "Constable (GD) in CAPFs, SSF, Rifleman (GD) in Assam Rifles."),
    ("SSC CPO", "SSC_CPO", "ssc", "SSC", "https://ssc.gov.in/", "Sub-Inspector in Delhi Police and CAPFs Examination."),
    ("SSC Stenographer", "SSC_STENO", "ssc", "SSC", "https://ssc.gov.in/", "Stenographer Grade C & D Examination."),
    ("SSC JE", "SSC_JE", "ssc", "SSC", "https://ssc.gov.in/", "Junior Engineer (Civil, Mechanical, Electrical) Examination."),
    ("SSC Selection Post", "SSC_SEL", "ssc", "SSC", "https://ssc.gov.in/", "SSC Selection Post Examination."),
    # Banking
    ("IBPS PO", "IBPS_PO", "banking", "IBPS", "https://www.ibps.in/", "IBPS Probationary Officer / Management Trainee."),
    ("IBPS Clerk", "IBPS_CLERK", "banking", "IBPS", "https://www.ibps.in/", "IBPS Clerical Cadre Examination."),
    ("IBPS SO", "IBPS_SO", "banking", "IBPS", "https://www.ibps.in/", "IBPS Specialist Officer Examination."),
    ("IBPS RRB PO", "IBPS_RRB_PO", "banking", "IBPS", "https://www.ibps.in/", "IBPS Regional Rural Banks Officer Scale-I."),
    ("IBPS RRB Clerk", "IBPS_RRB_CLK", "banking", "IBPS", "https://www.ibps.in/", "IBPS Regional Rural Banks Office Assistant."),
    ("SBI PO", "SBI_PO", "banking", "SBI", "https://sbi.co.in/web/careers", "State Bank of India Probationary Officer."),
    ("SBI Clerk", "SBI_CLERK", "banking", "SBI", "https://sbi.co.in/web/careers", "State Bank of India Junior Associate."),
    ("RBI Grade B", "RBI_GRB", "banking", "RBI", "https://www.rbi.org.in/", "Reserve Bank of India Grade B Officer."),
    ("RBI Assistant", "RBI_ASST", "banking", "RBI", "https://www.rbi.org.in/", "Reserve Bank of India Assistant."),
    ("NABARD Grade A", "NABARD_GRA", "banking", "NABARD", "https://www.nabard.org/", "NABARD Assistant Manager Grade A."),
    # Railway
    ("RRB NTPC", "RRB_NTPC", "railway", "RRB", "https://indianrailways.gov.in/", "Non-Technical Popular Categories."),
    ("RRB Group D", "RRB_GRPD", "railway", "RRB", "https://indianrailways.gov.in/", "RRB Level 1 Group D."),
    ("RRB ALP", "RRB_ALP", "railway", "RRB", "https://indianrailways.gov.in/", "Assistant Loco Pilot."),
    ("RRB Technician", "RRB_TECH", "railway", "RRB", "https://indianrailways.gov.in/", "RRB Technician Grade I & III."),
    ("RPF Constable", "RPF_CONST", "railway", "RPF", "https://indianrailways.gov.in/", "Railway Protection Force Constable."),
    ("RPF SI", "RPF_SI", "railway", "RPF", "https://indianrailways.gov.in/", "Railway Protection Force Sub-Inspector."),
    ("RRB JE", "RRB_JE", "railway", "RRB", "https://indianrailways.gov.in/", "Railway Junior Engineer."),
    # Defence
    ("AFCAT", "AFCAT", "defence", "IAF", "https://afcat.cdac.in/", "Air Force Common Admission Test."),
    ("Agniveer", "AGNIVEER", "defence", "Indian Armed Forces", "https://joinindianarmy.nic.in/", "Agnipath Scheme Agniveer Recruitment."),
    ("Indian Army", "ARMY", "defence", "Indian Army", "https://joinindianarmy.nic.in/", "Indian Army Recruitment Examinations."),
    ("Indian Navy", "NAVY", "defence", "Indian Navy", "https://www.joinindiannavy.gov.in/", "Indian Navy SSR/MR/Officer Examinations."),
    ("Indian Air Force", "IAF", "defence", "Indian Air Force", "https://agnipathvayu.cdac.in/", "Indian Air Force Airmen/Officer Examinations."),
    ("Coast Guard", "ICG", "defence", "Indian Coast Guard", "https://joinindiancoastguard.cdac.in/", "Indian Coast Guard Navik/Yantrik/Assistant Commandant."),
    # Teaching
    ("CTET", "CTET", "teaching", "CBSE", "https://ctet.nic.in/", "Central Teacher Eligibility Test."),
    ("UPTET", "UPTET", "teaching", "UPBEB", "https://updeled.gov.in/", "Uttar Pradesh Teacher Eligibility Test."),
    ("UGC NET", "UGC_NET", "teaching", "NTA", "https://ugcnet.nta.ac.in/", "University Grants Commission National Eligibility Test."),
    ("KVS", "KVS", "teaching", "KVS", "https://kvsangathan.nic.in/", "Kendriya Vidyalaya Sangathan PRT/TGT/PGT."),
    ("NVS", "NVS", "teaching", "NVS", "https://navodaya.gov.in/", "Navodaya Vidyalaya Samiti Teaching Recruitment."),
    ("DSSSB", "DSSSB", "teaching", "DSSSB", "https://dsssb.delhi.gov.in/", "Delhi Subordinate Services Selection Board."),
    ("State TET", "STATE_TET", "teaching", "State Boards", "", "State Teacher Eligibility Tests."),
    # State Government Exams
    ("UPPSC", "UPPSC", "state", "UPPSC", "https://uppsc.up.nic.in/", "Uttar Pradesh Public Service Commission PCS."),
    ("UPSSSC PET", "UPSSSC_PET", "state", "UPSSSC", "https://upsssc.gov.in/", "UP Preliminary Eligibility Test."),
    ("UP Police Constable", "UPP_CONST", "state", "UPPRPB", "https://uppbpb.gov.in/", "Uttar Pradesh Police Constable Recruitment."),
    ("UP Police SI", "UPP_SI", "state", "UPPRPB", "https://uppbpb.gov.in/", "Uttar Pradesh Police Sub-Inspector Recruitment."),
    ("BPSC", "BPSC", "state", "BPSC", "https://www.bpsc.bih.nic.in/", "Bihar Public Service Commission."),
    ("BSSC", "BSSC", "state", "BSSC", "https://bssc.bihar.gov.in/", "Bihar Staff Selection Commission."),
    ("MPPSC", "MPPSC", "state", "MPPSC", "https://mppsc.mp.gov.in/", "Madhya Pradesh Public Service Commission."),
    ("RPSC", "RPSC", "state", "RPSC", "https://rpsc.rajasthan.gov.in/", "Rajasthan Public Service Commission."),
    ("HPSC", "HPSC", "state", "HPSC", "https://hpsc.gov.in/", "Haryana Public Service Commission."),
    ("JPSC", "JPSC", "state", "JPSC", "https://www.jpsc.gov.in/", "Jharkhand Public Service Commission."),
]

CATEGORY_SUBJECTS = {
    "upsc": ["History", "Geography", "Indian Polity", "Economics", "General Science", "Current Affairs", "General Knowledge"],
    "ssc": ["General Awareness", "Current Affairs", "Quantitative Aptitude", "Reasoning", "English", "Computer Awareness"],
    "banking": ["Quantitative Aptitude", "Reasoning", "English", "General Awareness", "Current Affairs", "Computer Awareness"],
    "railway": ["General Awareness", "Current Affairs", "Mathematics", "Reasoning", "General Science"],
    "defence": ["Mathematics", "English", "General Knowledge", "Physics", "Chemistry", "Current Affairs"],
    "teaching": ["General Awareness", "Current Affairs", "Reasoning", "English", "Child Development & Pedagogy"],
    "state": ["General Knowledge", "Current Affairs", "History", "Geography", "Indian Polity", "Economics", "General Science"],
}


class Command(BaseCommand):
    help = "Seed comprehensive examination catalog, subjects, and base metadata."

    def handle(self, *args, **options):
        QuestionType.objects.get_or_create(
            code="single_choice", defaults={"name": "Single Choice", "supports_multiple_answers": False}
        )
        QuestionType.objects.get_or_create(
            code="multiple_choice", defaults={"name": "Multiple Choice", "supports_multiple_answers": True}
        )
        for level_name, order in [("Easy", 1), ("Medium", 2), ("Hard", 3)]:
            DifficultyLevel.objects.get_or_create(name=level_name, defaults={"order": order})

        subjects_by_name = {}
        for idx, subj_name in enumerate(sorted({s for subs in CATEGORY_SUBJECTS.values() for s in subs}), start=1):
            code = slugify(subj_name).replace("-", "_").upper()[:30]
            subj = Subject.objects.filter(name=subj_name).first() or Subject.objects.filter(code=code).first()
            if not subj:
                subj = Subject.objects.create(name=subj_name, code=code, order=idx)
            subjects_by_name[subj_name] = subj
            Topic.objects.get_or_create(name=f"{subj_name} Core", subject=subj, defaults={"order": 1})

        created_exams = 0
        for order_idx, (name, code, cat, body, url, desc) in enumerate(EXAM_CATALOG, start=1):
            exam = Examination.objects.filter(code=code).first() or Examination.objects.filter(name=name).first()
            created = exam is None
            if not exam:
                exam = Examination(code=code, name=name)
            exam.name = name
            exam.slug = slugify(name)
            exam.category = cat
            exam.conducting_body = body
            exam.official_url = url
            exam.description = desc
            exam.is_active = True
            exam.order = order_idx
            exam.save()
            if created:
                created_exams += 1
            for subj_name in CATEGORY_SUBJECTS.get(cat, []):
                subjects_by_name[subj_name].examinations.add(exam)

        self.stdout.write(self.style.SUCCESS(f"Seeded {len(EXAM_CATALOG)} examinations ({created_exams} new) and {len(subjects_by_name)} subjects."))
