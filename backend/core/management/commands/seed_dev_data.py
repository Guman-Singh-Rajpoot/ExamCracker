"""
Seed DEVELOPMENT-ONLY sample data (clearly labelled is_sample=True).

Sample questions cover stable, well-established general knowledge only.
Sample current affairs entries are placeholders titled '[SAMPLE]' from the
fictional source 'ExamCracker Dev Seed (NOT REAL NEWS)' — they must never be
presented as real news. Real content enters via the admin CMS / CSV import
with source attribution.

Usage:  python manage.py seed_dev_data            (aborts if data exists)
        python manage.py seed_dev_data --force    (wipes core data first)
"""
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from django.contrib.auth import get_user_model

from core.models import (
    StudentProfile, Examination, Subject, Topic, QuestionType, DifficultyLevel,
    Question, QuestionOption, QuestionExplanation, CurrentAffair, MockTest,
)

User = get_user_model()
SAMPLE_SOURCE = 'ExamCracker Dev Seed (NOT REAL NEWS)'


EXAMS = [
    ('UPSC CSE', 'UPSC', 'civil_services', 'Union Public Service Commission', 'https://www.upsc.gov.in'),
    ('UPPSC PCS', 'UPPSC', 'civil_services', 'Uttar Pradesh Public Service Commission', 'https://www.uppsc.up.nic.in'),
    ('BPSC', 'BPSC', 'civil_services', 'Bihar Public Service Commission', 'https://www.bpsc.bih.nic.in'),
    ('MPPSC', 'MPPSC', 'civil_services', 'Madhya Pradesh Public Service Commission', 'https://www.mppsc.mp.gov.in'),
    ('SSC CGL', 'SSC-CGL', 'ssc', 'Staff Selection Commission', 'https://ssc.gov.in'),
    ('SSC CHSL', 'SSC-CHSL', 'ssc', 'Staff Selection Commission', 'https://ssc.gov.in'),
    ('SSC MTS', 'SSC-MTS', 'ssc', 'Staff Selection Commission', 'https://ssc.gov.in'),
    ('SSC GD', 'SSC-GD', 'ssc', 'Staff Selection Commission', 'https://ssc.gov.in'),
    ('SSC CPO', 'SSC-CPO', 'ssc', 'Staff Selection Commission', 'https://ssc.gov.in'),
    ('IBPS PO', 'IBPS-PO', 'banking', 'Institute of Banking Personnel Selection', 'https://ibps.in'),
    ('IBPS Clerk', 'IBPS-CLERK', 'banking', 'Institute of Banking Personnel Selection', 'https://ibps.in'),
    ('SBI PO', 'SBI-PO', 'banking', 'State Bank of India', 'https://bank.sbi'),
    ('SBI Clerk', 'SBI-CLERK', 'banking', 'State Bank of India', 'https://bank.sbi'),
    ('RBI Grade B', 'RBI-GRADE-B', 'banking', 'Reserve Bank of India', 'https://www.rbi.org.in'),
    ('RRB NTPC', 'RRB-NTPC', 'railways', 'Railway Recruitment Boards', 'https://www.indianrailways.gov.in'),
    ('RRB Group D', 'RRB-GROUP-D', 'railways', 'Railway Recruitment Boards', 'https://www.indianrailways.gov.in'),
    ('RRB ALP', 'RRB-ALP', 'railways', 'Railway Recruitment Boards', 'https://www.indianrailways.gov.in'),
    ('NDA', 'NDA', 'defence', 'Union Public Service Commission', 'https://www.upsc.gov.in'),
    ('CDS', 'CDS', 'defence', 'Union Public Service Commission', 'https://www.upsc.gov.in'),
    ('AFCAT', 'AFCAT', 'defence', 'Indian Air Force', ''),
    ('CAPF', 'CAPF', 'defence', 'Union Public Service Commission', 'https://www.upsc.gov.in'),
    ('CTET', 'CTET', 'teaching', 'CBSE / CTET', 'https://ctet.nic.in'),
    ('UP Police', 'UPP', 'police', 'Uttar Pradesh Police Recruitment & Promotion Board', ''),
    ('State Police', 'STATE-POLICE', 'police', 'State Police Recruitment Boards', ''),
]

SUBJECTS = [
    ('General Knowledge & Current Affairs', 'GK-CA'),
    ('Indian Polity & Constitution', 'POLITY'),
    ('History of India', 'HISTORY'),
    ('Indian & World Geography', 'GEOGRAPHY'),
    ('Economy & Banking Awareness', 'ECONOMY'),
    ('Science & Technology', 'SCIENCE'),
    ('Environment & Ecology', 'ENVIRONMENT'),
    ('Art & Culture', 'ART-CULTURE'),
    ('Quantitative Aptitude', 'QUANT'),
    ('Reasoning Ability', 'REASONING'),
    ('English Language', 'ENGLISH'),
    ('Static General Knowledge', 'STATIC-GK'),
]

GK_TOPICS = [
    'National Current Affairs', 'International Current Affairs', 'Sports',
    'Awards and Honours', 'Government Schemes', 'Important Appointments',
    'Books and Authors', 'Important Days and Themes', 'Defence Exercises',
    'Reports and Rankings', 'Summits and Conferences',
    'Miscellaneous Current Affairs',
]

POLICY_TOPICS = ['Indian Constitution', 'Parliament & Legislature', 'Fundamental Rights & Duties', 'Judiciary', 'Panchayati Raj']
HISTORY_TOPICS = ['Ancient India', 'Medieval India', 'Modern India', 'Indian National Movement']
GEO_TOPICS = ['Physical Geography', 'Indian Geography', 'World Geography', 'Environment & Natural Resources']
ECON_TOPICS = ['Indian Economy Basics', 'Banking & Finance', 'RBI & Monetary Policy', 'Budget & Taxation', 'Five-Year Plans & NITI Aayog']
SCI_TOPICS = ['Physics', 'Chemistry', 'Biology', 'Space & ISRO', 'Technology & Innovation']
ENV_TOPICS = ['Climate Change', 'Biodiversity', 'Conservation & Acts', 'Pollution & Agreements']
ART_TOPICS = ['Classical Dance & Music', 'Architecture & Monuments', 'Festivals & Heritage', 'Literature']
STATIC_TOPICS = ['Static GK — Sports', 'Static GK — Geography', 'Static GK — Economy', 'Miscellaneous Static GK']

QUESTION_TYPES = [
    ('single_correct', 'Single Correct MCQ', False, 1.0, 0.25, False, 0.25),
    ('multiple_correct', 'Multiple Correct MCQ', True, 2.0, 0.5, True, 0.5),
    ('true_false', 'True / False', False, 1.0, 0.0, False, 0.25),
    ('assertion_reason', 'Assertion & Reason', False, 1.0, 0.25, False, 0.25),
    ('statement_based', 'Statement Based', False, 1.0, 0.25, False, 0.25),
    ('fill_blank', 'Fill in the Blanks', False, 1.0, 0.25, False, 0.25),
    ('match_following', 'Match the Following', False, 1.0, 0.25, False, 0.25),
]

DIFFICULTIES = [('Easy', 0), ('Medium', 1), ('Hard', 2)]

# (question_text, hi, type, difficulty, topic_path, [(option, is_correct)...], explanation)
SAMPLE_QUESTIONS = [
    ('Who is regarded as the chairman of the drafting committee of the Indian Constitution?',
     'भारतीय संविधान की प्रारूप समिति के अध्यक्ष को कौन माना जाता है?',
     'single_correct', 'Easy', ('POLITY', 'Indian Constitution'),
     [('Dr. B.R. Ambedkar', True), ('Jawaharlal Nehru', False), ('Sardar Vallabhbhai Patel', False), ('Rajendra Prasad', False)],
     'Dr. B.R. Ambedkar chaired the Drafting Committee of the Constituent Assembly and is widely regarded as the principal architect of the Indian Constitution.'),
    ('The President of India is elected by which electoral system?',
     'भारत के राष्ट्रपति का चुनाव किस निर्वाचक पद्धति से होता है?',
     'single_correct', 'Medium', ('POLITY', 'Parliament & Legislature'),
     [('First-Past-the-Post', False), ('Proportional Representation by Single Transferable Vote', True), ('Two-round runoff', False), ('Direct universal adult franchise', False)],
     'Article 55 provides for proportional representation by means of the single transferable vote, with secret ballot.'),
    ('Which of the following are Fundamental Duties under the Indian Constitution?',
     'निम्नलिखित में से कौन-से भारतीय संविधान के मूल कर्तव्य हैं?',
     'multiple_correct', 'Medium', ('POLITY', 'Fundamental Rights & Duties'),
     [('To abide by the Constitution and respect its ideals', True), ('To promote harmony and spirit of common brotherhood', True), ('To pay income tax', False), ('To protect and improve the natural environment', True)],
     'Fundamental Duties (Part IVA, Article 51A) were inserted by the 42nd Amendment Act, 1976. Paying income tax is a legal duty but not a Fundamental Duty.'),
    ('Identify the statements that are correct about the Directive Principles of State Policy.',
     'राज्य के नीति निदेशक सिद्धांतों के बारे में सही कथन पहचानिए।',
     'statement_based', 'Hard', ('POLITY', 'Fundamental Rights & Duties'),
     [('They are justiciable in courts', False), ('They guide the State in governance', True), ('They were borrowed from the Irish Constitution', True), ('They are enforceable by writ petition', False)],
     'DPSP (Part IV) are non-justiciable but fundamental in the governance of the country; the concept was borrowed from the Irish Constitution (which had adopted it from Spain).'),
    ('The Planning Commission was replaced by NITI Aayog in which year?',
     'योजना आयोग का स्थान नीति आयोग ने किस वर्ष लिया?',
     'fill_blank', 'Easy', ('ECONOMY', 'Five-Year Plans & NITI Aayog'),
     [('2014', False), ('2015', True), ('2016', False), ('2017', False)],
     'The Planning Commission was dissolved on 13 August 2014 and NITI Aayog (National Institution for Transforming India) was constituted on 1 January 2015.'),
    ('Which committee recommended the setting up of the Reserve Bank of India?',
     'भारतीय रिज़र्व बैंक की स्थापना किस समिति की सिफारिश पर हुई?',
     'single_correct', 'Hard', ('ECONOMY', 'RBI & Monetary Policy'),
     [('Hilton Young Commission', True), ('Gadgil Committee', False), ('Narasimham Committee', False), ('Chakravarty Committee', False)],
     'The Hilton Young Commission (Royal Commission on Indian Currency and Finance) recommended the creation of RBI, which was established in 1935.'),
    ('The Quit India Movement was launched in which year?',
     'भारत छोड़ो आंदोलन किस वर्ष प्रारंभ हुआ?',
     'single_correct', 'Easy', ('HISTORY', 'Indian National Movement'),
     [('1930', False), ('1935', False), ('1942', True), ('1947', False)],
     'The Quit India Movement (Bharat Chhodo Andolan) was launched by Mahatma Gandhi on 8 August 1942 at the Bombay session of the All-India Congress Committee.'),
    ('Match the following: (A) Battle of Plassey (B) Battle of Buxar (C) Revolt of 1857 — with years (1) 1757 (2) 1764 (3) 1857. Correct pairing:',
     'सुमेलित कीजिए: (A) प्लासी का युद्ध (B) बक्सर का युद्ध (C) 1857 का विद्रोह — वर्ष (1) 1757 (2) 1764 (3) 1857। सही युग्म:',
     'match_following', 'Medium', ('HISTORY', 'Modern India'),
     [('A-1, B-2, C-3', True), ('A-2, B-1, C-3', False), ('A-1, B-3, C-2', False), ('A-3, B-2, C-1', False)],
     'Battle of Plassey 1757 (Robert Clive vs Siraj-ud-Daulah); Battle of Buxar 1764 (Mir Qasim/combined forces vs British); Revolt of 1857 (First War of Independence).'),
    ('Which layer of the Earth is also called the barysphere?',
     'पृथ्वी की कौन-सी परत को बैरीस्फीयर भी कहा जाता है?',
     'single_correct', 'Medium', ('GEOGRAPHY', 'Physical Geography'),
     [('Crust', False), ('Mantle', False), ('Core', True), ('Asthenosphere', False)],
     'The core is called the barysphere because of its high density (bary = heavy). It is mainly composed of iron and nickel.'),
    ('Assertion (A): The Indo-Gangetic Plain is one of the most densely populated regions in the world.\nReason (R): It has fertile alluvial soils and abundant water resources.',
     'अभिकथन (A): इंडो-गंगा का मैदान विश्व के सर्वाधिक सघन जनसंख्या वाले क्षेत्रों में से एक है।\nकारण (R): यहाँ उपजाऊ जलोढ़ मिट्टी और प्रचुर जल संसाधन हैं।',
     'assertion_reason', 'Medium', ('GEOGRAPHY', 'Indian Geography'),
     [('Both A and R are true and R is the correct explanation of A', True), ('Both A and R are true but R is NOT the correct explanation of A', False), ('A is true but R is false', False), ('A is false but R is true', False)],
     'High agricultural productivity from alluvial soils plus perennial river systems supports dense settlement across the Indo-Gangetic plains.'),
    ('Chandrayaan-3 successfully landed on the Moon in which year?',
     'चंद्रयान-3 का चंद्रमा पर सफल लैंडिंग किस वर्ष हुआ?',
     'single_correct', 'Easy', ('SCIENCE', 'Space & ISRO'),
     [('2021', False), ('2022', False), ('2023', True), ('2024', False)],
     'ISRO’s Chandrayaan-3 (Vikram lander and Pragyan rover) made a soft landing near the lunar south pole on 23 August 2023.'),
    ('Which of the following gases is the most abundant in Earth’s atmosphere?',
     'निम्नलिखित में से कौन-सी गैस पृथ्वी के वायुमंडल में सबसे अधिक मात्रा में है?',
     'true_false', 'Easy', ('SCIENCE', 'Physics'),
     [('Oxygen', False), ('Nitrogen', True)],
     'Nitrogen makes up about 78% of Earth’s atmosphere; oxygen about 21%.'),
    ('The Paris Agreement (2015) primarily deals with which issue?',
     'पेरिस समझौता (2015) मुख्यतः किस मुद्दे से संबंधित है?',
     'single_correct', 'Medium', ('ENVIRONMENT', 'Climate Change'),
     [('Ozone depletion', False), ('Climate change mitigation and adaptation', True), ('Desertification', False), ('Wetland conservation', False)],
     'The Paris Agreement aims to strengthen the global response to climate change by limiting global warming well below 2°C, pursuing efforts towards 1.5°C.'),
    ('UNESCO World Heritage Site ‘Hampi’ is located in which state?',
     'यूनेस्को विश्व धरोहर ‘हम्पी’ किस राज्य में स्थित है?',
     'single_correct', 'Easy', ('ART-CULTURE', 'Architecture & Monuments'),
     [('Tamil Nadu', False), ('Karnataka', True), ('Andhra Pradesh', False), ('Odisha', False)],
     'Hampi, the ruins of the Vijayanagara Empire, is in Karnataka and is a UNESCO World Heritage Site.'),
    ('Which sport is associated with the ‘Uber Cup’?',
     'कौन-सा खेल ‘उबर कप’ से संबंधित है?',
     'single_correct', 'Easy', ('GK-CA', 'Static GK — Sports'),
     [('Table Tennis', False), ('Badminton (women)', True), ('Hockey', False), ('Lawn Tennis', False)],
     'The Uber Cup is the women’s equivalent of the Thomas Cup in badminton.'),
]


class Command(BaseCommand):
    help = 'Seed development-only SAMPLE data (clears existing data with --force).'

    def add_arguments(self, parser):
        parser.add_argument('--force', action='store_true', help='Wipe core data before seeding.')

    @transaction.atomic
    def handle(self, *args, **options):
        force = options['force']
        if Examination.objects.exists() and not force:
            self.stdout.write(self.style.WARNING('Data already exists. Use --force to wipe and re-seed.'))
            return

        if force:
            for model in [QuestionOption, QuestionExplanation, Question, CurrentAffair, MockTest, Topic, Subject, Examination, QuestionType, DifficultyLevel]:
                model.objects.all().delete()
            User.objects.filter(username__in=['admin', 'demo_student']).delete()

        # Users (dev-only credentials, documented in README)
        admin = User.objects.create_superuser('admin', 'admin@examcracker.local', 'admin123')
        admin.role = 'admin'
        admin.save()
        student = User.objects.create_user('demo_student', 'student@examcracker.local', 'student123', first_name='Demo', last_name='Student')
        student.role = 'student'
        student.save()
        StudentProfile.objects.create(user=student, daily_practice_target=10, longest_streak=0, current_streak=0)

        # Question types & difficulties
        types = {}
        for code, name, multi, correct, negative, partial, per_opt in QUESTION_TYPES:
            types[code] = QuestionType.objects.create(
                code=code, name=name, supports_multiple_answers=multi,
                correct_marks=correct, negative_marks=negative,
                partial_marking=partial, partial_marks_per_option=per_opt)
        difficulties = {}
        for name, order in DIFFICULTIES:
            difficulties[name] = DifficultyLevel.objects.create(name=name, order=order)

        # Examinations
        exams = {}
        for i, (name, code, category, body, url) in enumerate(EXAMS):
            exams[code] = Examination.objects.create(
                name=name, code=code, category=category, conducting_body=body,
                official_url=url, order=i,
                description=f'{name} — preparation with exam-specific syllabus, PYQs and mock tests. (Development seed; verify exam details from official notifications.)')

        # Subjects
        subjects = {}
        for i, (name, code) in enumerate(SUBJECTS):
            subject = Subject.objects.create(name=name, code=code, order=i)
            subject.examinations.set(exams.values())
            subjects[code] = subject

        # Topics
        topic_map = {}
        topic_plan = [
            ('GK-CA', GK_TOPICS), ('POLITY', POLICY_TOPICS), ('HISTORY', HISTORY_TOPICS),
            ('GEOGRAPHY', GEO_TOPICS), ('ECONOMY', ECON_TOPICS), ('SCIENCE', SCI_TOPICS),
            ('ENVIRONMENT', ENV_TOPICS), ('ART-CULTURE', ART_TOPICS), ('STATIC-GK', STATIC_TOPICS),
        ]
        for subject_code, names in topic_plan:
            subject = subjects[subject_code]
            for j, name in enumerate(names):
                topic_map[(subject_code, name)] = Topic.objects.create(name=name, subject=subject, order=j)

        # Sample questions (stable knowledge only; is_sample=True)
        created_questions = []
        for text, text_hi, qtype_code, diff_name, (subject_code, topic_name), options, explanation in SAMPLE_QUESTIONS:
            topic = topic_map.get((subject_code, topic_name))
            question = Question.objects.create(
                question_text=f'[SAMPLE] {text}',
                question_text_hi=f'[SAMPLE] {text_hi}' if text_hi else '',
                question_type=types[qtype_code],
                difficulty=difficulties[diff_name],
                status='published',
                is_sample=True,
                source='ExamCracker sample question bank (development)',
                created_by=admin,
            )
            question.examinations.set(exams.values())
            question.subjects.add(subjects[subject_code])
            if topic:
                question.topics.add(topic)
            for i, (opt, is_correct) in enumerate(options, start=1):
                QuestionOption.objects.create(question=question, option_text=opt, order=i, is_correct=is_correct)
            QuestionExplanation.objects.create(question=question, content=explanation)
            created_questions.append(question)

        # Sample current affairs (explicitly fake placeholders, is_sample=True)
        today = timezone.localdate()
        created_affairs = []
        for days_ago, title in [
            (0, 'Sample item A — placeholder daily briefing entry for development testing'),
            (0, 'Sample item B — placeholder daily briefing entry for development testing'),
            (1, 'Sample item C — placeholder entry for date-wise archive testing'),
            (3, 'Sample item D — placeholder entry for weekly practice testing'),
            (7, 'Sample item E — placeholder entry for monthly revision testing'),
        ]:
            affair = CurrentAffair.objects.create(
                title=f'[SAMPLE] {title}',
                summary='Development placeholder. Not real news. Add verified items via admin CMS with source attribution.',
                content='This is a development-only placeholder used to test the daily current affairs pipeline, archives and date-wise practice. It contains no factual current-affairs information.',
                event_date=today - timedelta(days=days_ago),
                publication_date=today - timedelta(days=days_ago),
                source=SAMPLE_SOURCE,
                source_url='',
                exam_relevance='Development testing only',
                verification_status='unverified',
                is_published=True,
                is_sample=True,
                created_by=admin,
            )
            affair.topics.add(topic_map[('GK-CA', 'Miscellaneous Current Affairs')])
            created_affairs.append(affair)

        # Link sample questions to sample current affairs so date-based practice quizzes work in dev
        for idx, q in enumerate(created_questions[:5]):
            q.current_affair = created_affairs[idx % len(created_affairs)]
            q.save(update_fields=['current_affair'])

        # Sample mock test
        mock = MockTest.objects.create(
            title='[SAMPLE] General Awareness Mini Mock (25 min)',
            description='Development sample mock test built from sample questions.',
            examination=exams['SSC-CGL'],
            total_questions=min(len(created_questions), 10),
            time_limit_minutes=25,
            passing_marks=2.0,
            instructions='Sample instructions. Read each question carefully. Negative marking applies.',
            is_active=True,
            is_sample=True,
            created_by=admin,
        )
        mock.questions.set(created_questions)

        self.stdout.write(self.style.SUCCESS(
            f'Seeded {len(created_questions)} sample questions, {len(exams)} examinations, '
            f'5 sample current-affairs placeholders, 1 sample mock test.\n'
            f'Dev credentials — admin: admin / admin123 ; student: demo_student / student123'))
