import { LearnerCategory, PrismaClient, RoleCode } from '@prisma/client';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const roles: Array<{
    code: RoleCode;
    name: string;
    description: string;
  }> = [
    {
      code: RoleCode.STUDENT,
      name: 'Student',
      description: 'Standard learner account across School, College, Competitive, or Professional tracks.',
    },
    {
      code: RoleCode.EDUCATOR,
      name: 'Educator',
      description: 'Educator able to author curated study materials and practice questions.',
    },
    {
      code: RoleCode.MODERATOR,
      name: 'Moderator',
      description: 'Content reviewer for PYQs, question banks, and flagged items.',
    },
    {
      code: RoleCode.ADMIN,
      name: 'Administrator',
      description: 'Platform administrator managing exams, syllabuses, marking schemes, and users.',
    },
    {
      code: RoleCode.SUPER_ADMIN,
      name: 'Super Administrator',
      description: 'Highest governance role with full system configuration permissions.',
    },
  ];

  for (const role of roles) {
    await prisma.role.upsert({
      where: { code: role.code },
      update: { name: role.name, description: role.description },
      create: role,
    });
  }

  const examSeeds = [
    {
      code: 'CBSE-CLASS-12-SCI',
      name: 'CBSE Class 12 Science Board Preparation',
      category: LearnerCategory.SCHOOL,
      conductingBody: 'CBSE',
      durationMinutes: 180,
      totalMarks: 70,
      positiveMarks: 1,
      negativeMarks: 0,
      configJson: { domainGroup: 'SCHOOL' },
    },
    {
      code: 'BTECH-CS-CORE',
      name: 'Undergraduate Computer Science Core',
      category: LearnerCategory.COLLEGE,
      conductingBody: 'University Curriculum',
      durationMinutes: 120,
      totalMarks: 100,
      positiveMarks: 2,
      negativeMarks: 0,
      configJson: { domainGroup: 'UNIVERSITY' },
    },
    {
      code: 'JEE-MAIN-MOCK',
      name: 'JEE Main Configurable Mock Track',
      category: LearnerCategory.COMPETITIVE,
      conductingBody: 'NTA (Configurable Schema)',
      durationMinutes: 180,
      totalMarks: 300,
      positiveMarks: 4,
      negativeMarks: 1,
      configJson: { domainGroup: 'ENGINEERING' },
    },
    {
      code: 'NEET-UG-MOCK',
      name: 'NEET UG Medical Entrance Track',
      category: LearnerCategory.COMPETITIVE,
      conductingBody: 'NTA (Configurable Schema)',
      durationMinutes: 200,
      totalMarks: 720,
      positiveMarks: 4,
      negativeMarks: 1,
      configJson: { domainGroup: 'MEDICAL' },
    },
    {
      code: 'UPSC-CSE-PRELIMS',
      name: 'UPSC Civil Services Prelims GS Track',
      category: LearnerCategory.COMPETITIVE,
      conductingBody: 'UPSC',
      durationMinutes: 120,
      totalMarks: 200,
      positiveMarks: 2,
      negativeMarks: 0.66,
      configJson: { domainGroup: 'GOVERNMENT' },
    },
    {
      code: 'NDA-CDS-PREP',
      name: 'NDA & CDS Defence Examination Track',
      category: LearnerCategory.COMPETITIVE,
      conductingBody: 'UPSC Defence',
      durationMinutes: 150,
      totalMarks: 300,
      positiveMarks: 2.5,
      negativeMarks: 0.83,
      configJson: { domainGroup: 'DEFENCE' },
    },
    {
      code: 'CAT-MBA-QUANT',
      name: 'CAT Management Aptitude Track',
      category: LearnerCategory.COMPETITIVE,
      conductingBody: 'IIM (Configurable Schema)',
      durationMinutes: 120,
      totalMarks: 198,
      positiveMarks: 3,
      negativeMarks: 1,
      configJson: { domainGroup: 'MANAGEMENT' },
    },
    {
      code: 'CLAT-UG-LAW',
      name: 'CLAT Law Entrance Track',
      category: LearnerCategory.COMPETITIVE,
      conductingBody: 'Consortium of NLUs',
      durationMinutes: 120,
      totalMarks: 120,
      positiveMarks: 1,
      negativeMarks: 0.25,
      configJson: { domainGroup: 'LAW' },
    },
    {
      code: 'PRO-CLOUD-ARCH',
      name: 'Cloud Solutions Architect Certification Prep',
      category: LearnerCategory.PROFESSIONAL,
      conductingBody: 'Industry Certification',
      durationMinutes: 130,
      totalMarks: 1000,
      positiveMarks: 15,
      negativeMarks: 0,
      configJson: { domainGroup: 'PROFESSIONAL' },
    },
  ];

  for (const exam of examSeeds) {
    await prisma.exam.upsert({
      where: { code: exam.code },
      update: exam,
      create: exam,
    });
  }

  const jeeExam = await prisma.exam.findUnique({
    where: { code: 'JEE-MAIN-MOCK' },
  });

  if (jeeExam) {
    const physics = await prisma.subject.upsert({
      where: { code: 'PHY-MECH' },
      update: { name: 'Physics', examId: jeeExam.id },
      create: {
        code: 'PHY-MECH',
        name: 'Physics',
        description: 'Core Physics syllabus including Mechanics and Electromagnetism.',
        examId: jeeExam.id,
        sortOrder: 1,
      },
    });

    const syllabus = await prisma.syllabus.upsert({
      where: {
        examId_subjectId_version: {
          examId: jeeExam.id,
          subjectId: physics.id,
          version: '1.0',
        },
      },
      update: { title: 'JEE Physics Core Syllabus v1.0' },
      create: {
        examId: jeeExam.id,
        subjectId: physics.id,
        version: '1.0',
        title: 'JEE Physics Core Syllabus v1.0',
        academicYear: '2026-2027',
      },
    });

    const chapter = await prisma.chapter.upsert({
      where: {
        syllabusId_code: {
          syllabusId: syllabus.id,
          code: 'CH-KINEMATICS',
        },
      },
      update: { title: 'Kinematics & Laws of Motion' },
      create: {
        syllabusId: syllabus.id,
        code: 'CH-KINEMATICS',
        title: 'Kinematics & Laws of Motion',
        sortOrder: 1,
        weightagePercent: 8.5,
      },
    });

    await prisma.topic.upsert({
      where: {
        chapterId_slug: {
          chapterId: chapter.id,
          slug: 'projectile-motion',
        },
      },
      update: { title: 'Projectile & Relative Motion' },
      create: {
        chapterId: chapter.id,
        title: 'Projectile & Relative Motion',
        slug: 'projectile-motion',
        estimatedMinutes: 60,
        sortOrder: 1,
      },
    });
  }

  // Part 11: Genuine Achievement Definitions (idempotent upsert)
  const achievementDefs = [
    {
      code: 'FIRST_STUDY_SESSION',
      title: 'First Study Session',
      description: 'Log your first completed study session in the Smart Study Planner.',
      category: 'Study Habit',
      points: 25,
      conditionType: 'STUDY_SESSIONS',
      threshold: 1,
      sortOrder: 1,
    },
    {
      code: 'FIRST_COMPLETED_CHAPTER',
      title: 'Chapter Finisher',
      description: 'Mark your first syllabus chapter or topic as completed.',
      category: 'Syllabus Mastery',
      points: 40,
      conditionType: 'COMPLETED_CHAPTERS',
      threshold: 1,
      sortOrder: 2,
    },
    {
      code: 'FIRST_MOCK_TEST',
      title: 'Mock Test Debut',
      description: 'Complete and submit your first full or sectional mock examination.',
      category: 'Examinations',
      points: 50,
      conditionType: 'MOCK_TESTS',
      threshold: 1,
      sortOrder: 3,
    },
    {
      code: 'FIRST_REVISION_SESSION',
      title: 'Spaced Revision Starter',
      description: 'Complete your first scheduled spaced-repetition review.',
      category: 'Revision',
      points: 25,
      conditionType: 'REVISION_SESSIONS',
      threshold: 1,
      sortOrder: 4,
    },
    {
      code: 'STREAK_7_DAYS',
      title: '7-Day Learning Streak',
      description: 'Maintain genuine learning activity across 7 consecutive calendar days.',
      category: 'Consistency',
      points: 100,
      conditionType: 'STREAK_DAYS',
      threshold: 7,
      sortOrder: 5,
    },
    {
      code: 'STREAK_30_DAYS',
      title: '30-Day Learning Streak',
      description: 'Sustain verified learning activity across 30 consecutive days.',
      category: 'Consistency',
      points: 350,
      conditionType: 'STREAK_DAYS',
      threshold: 30,
      sortOrder: 6,
    },
    {
      code: 'QUESTIONS_100_ATTEMPTED',
      title: 'Century of Practice',
      description: 'Attempt 100 verified practice or mock examination questions.',
      category: 'Examinations',
      points: 150,
      conditionType: 'QUESTIONS_ATTEMPTED',
      threshold: 100,
      sortOrder: 7,
    },
    {
      code: 'TOPIC_ACCURACY_IMPROVEMENT',
      title: 'Accuracy Climber',
      description: 'Achieve >=70% mastery in a tracked topic or show positive mock accuracy gain.',
      category: 'Mastery',
      points: 120,
      conditionType: 'TOPIC_ACCURACY_IMPROVEMENT',
      threshold: 1,
      sortOrder: 8,
    },
    {
      code: 'COMPLETED_LEARNING_ROADMAP',
      title: 'Roadmap Completer',
      description: 'Complete a multi-step study plan or goal chapter roadmap.',
      category: 'Planning',
      points: 200,
      conditionType: 'COMPLETED_ROADMAP',
      threshold: 1,
      sortOrder: 9,
    },
    {
      code: 'FIRST_COMPLETED_CODING_PROJECT',
      title: 'First Coding Project',
      description: 'Complete a practical coding project milestone under a technical goal.',
      category: 'Projects',
      points: 150,
      conditionType: 'COMPLETED_CODING_PROJECT',
      threshold: 1,
      sortOrder: 10,
    },
  ] as const;

  for (const def of achievementDefs) {
    await prisma.achievement.upsert({
      where: { code: def.code },
      update: {
        title: def.title,
        description: def.description,
        category: def.category,
        points: def.points,
        conditionType: def.conditionType,
        threshold: def.threshold,
        sortOrder: def.sortOrder,
      },
      create: { ...def },
    });
  }

  console.log('Seed completed safely (roles, configurable exams, syllabus, achievements).');
}

main()
  .catch((error) => {
    console.error('Database seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
