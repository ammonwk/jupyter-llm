// Load environment variables
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

import { TemplateService } from '../services/TemplateService';
import { Template } from '../types/template';
import { v4 as uuidv4 } from 'uuid';

const templates: Omit<Template, 'id' | 'usageCount' | 'createdAt' | 'updatedAt'>[] = [
  {
    name: "Product Review Analysis Pipeline",
    description: "Extract insights from product reviews using multi-step AI analysis",
    category: "research",
    difficulty: "beginner",
    tags: ["product-analysis", "reviews", "sentiment", "insights"],
    estimatedTime: "5 mins",
    isOfficial: true,
    cells: [
      {
        id: uuidv4(),
        type: "markdown",
        content: "# Product Review Analysis Pipeline\n\nThis template helps you analyze product reviews systematically by extracting themes, rating aspects, and generating executive summaries.",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Extract the key themes from this product review and categorize them into positive and negative aspects:\n\n[PASTE YOUR PRODUCT REVIEW HERE]\n\nPlease provide:\n1. Positive themes\n2. Negative themes\n3. Overall sentiment",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Based on these themes: {{output_2}}\n\nRate each aspect mentioned (e.g., quality, price, usability, design) on a scale of 1-5 and provide reasoning for each rating.",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 2,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Create an executive summary combining:\n- Themes: {{output_2}}\n- Ratings: {{output_3}}\n\nFormat as a concise bullet-point report for product managers with actionable insights.",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 3,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
    ],
    variables: []
  },

  {
    name: "Content Generation Pipeline",
    description: "Turn a single topic into blog post, social media, and email content",
    category: "marketing",
    difficulty: "beginner",
    tags: ["content", "blog", "social-media", "email", "marketing"],
    estimatedTime: "10 mins",
    isOfficial: true,
    cells: [
      {
        id: uuidv4(),
        type: "markdown",
        content: "# Content Generation Pipeline\n\nTransform one topic into multiple content formats: blog post outline, social media posts, and email newsletter content.",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Create a comprehensive blog post outline for this topic: [YOUR TOPIC HERE]\n\nInclude:\n- Compelling headline\n- 5-7 main sections with brief descriptions\n- Key takeaways for each section\n- Call-to-action ideas",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Based on this blog outline: {{output_2}}\n\nCreate 5 engaging social media posts (Twitter/LinkedIn) that highlight different aspects of the topic. Make them attention-grabbing and shareable.",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 2,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Write an email newsletter section based on:\n- Blog outline: {{output_2}}\n- Social posts: {{output_3}}\n\nCreate an engaging 200-word newsletter snippet with a compelling subject line.",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 3,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
    ],
    variables: []
  },

  {
    name: "Data Extraction & Cleaning",
    description: "Extract structured data from unstructured text and clean it for analysis",
    category: "research",
    difficulty: "intermediate",
    tags: ["data-extraction", "cleaning", "analysis", "structured-data"],
    estimatedTime: "8 mins",
    isOfficial: true,
    cells: [
      {
        id: uuidv4(),
        type: "markdown",
        content: "# Data Extraction & Cleaning Pipeline\n\nExtract structured information from messy text data and prepare it for analysis.",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Extract structured data from this text and format as JSON:\n\n[PASTE YOUR UNSTRUCTURED TEXT HERE]\n\nExtract:\n- Names, dates, locations, numbers\n- Key entities and their relationships\n- Any contact information\n\nReturn as clean JSON format.",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Clean and validate this extracted data: {{output_2}}\n\n- Fix any formatting inconsistencies\n- Standardize date formats\n- Remove duplicates\n- Flag any suspicious or incomplete entries",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 2,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Generate a summary report of the cleaned data: {{output_3}}\n\nInclude:\n- Total records processed\n- Data quality assessment\n- Key patterns or insights found\n- Recommendations for further analysis",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 3,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
    ],
    variables: []
  },

  {
    name: "Customer Support Automation",
    description: "Categorize support tickets and generate response templates",
    category: "business",
    difficulty: "intermediate",
    tags: ["customer-support", "tickets", "automation", "responses"],
    estimatedTime: "7 mins",
    isOfficial: true,
    cells: [
      {
        id: uuidv4(),
        type: "markdown",
        content: "# Customer Support Automation\n\nAutomatically categorize support tickets and generate appropriate response templates.",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Analyze this customer support ticket and categorize it:\n\n[PASTE CUSTOMER TICKET HERE]\n\nProvide:\n1. Category (billing, technical, feature request, complaint, etc.)\n2. Priority level (low, medium, high, urgent)\n3. Required expertise level\n4. Estimated resolution time",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Based on this ticket analysis: {{output_2}}\n\nGenerate a professional response template that:\n- Acknowledges the customer's concern\n- Provides initial guidance or next steps\n- Sets appropriate expectations\n- Maintains a helpful, empathetic tone",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 2,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Create follow-up actions based on:\n- Ticket analysis: {{output_2}}\n- Response template: {{output_3}}\n\nList specific steps for the support agent including internal processes, escalation criteria, and timeline.",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 3,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
    ],
    variables: []
  },

  {
    name: "Research Paper Summarizer",
    description: "Extract key insights from academic papers and research documents",
    category: "research",
    difficulty: "advanced",
    tags: ["research", "academic", "papers", "summarization", "insights"],
    estimatedTime: "12 mins",
    isOfficial: true,
    cells: [
      {
        id: uuidv4(),
        type: "markdown",
        content: "# Research Paper Summarizer\n\nExtract and synthesize key insights from academic papers and research documents.",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Extract the core elements from this research paper:\n\n[PASTE PAPER ABSTRACT/CONTENT HERE]\n\nProvide:\n1. Main research question/hypothesis\n2. Methodology used\n3. Key findings\n4. Limitations mentioned\n5. Practical implications",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Analyze the methodology and findings: {{output_2}}\n\nEvaluate:\n- Strength of the research design\n- Quality of evidence presented\n- Potential biases or confounding factors\n- Generalizability of results",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 2,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Create an executive summary combining:\n- Core elements: {{output_2}}\n- Analysis: {{output_3}}\n\nWrite a 250-word summary suitable for stakeholders who need to understand the research implications without reading the full paper.",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 3,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
    ],
    variables: []
  },

  {
    name: "Code Documentation Generator",
    description: "Generate comprehensive documentation for code functions and APIs",
    category: "development",
    difficulty: "intermediate",
    tags: ["documentation", "code", "api", "functions", "development"],
    estimatedTime: "6 mins",
    isOfficial: true,
    cells: [
      {
        id: uuidv4(),
        type: "markdown",
        content: "# Code Documentation Generator\n\nGenerate comprehensive documentation for functions, classes, and APIs from code snippets.",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Analyze this code and extract its core functionality:\n\n```\n[PASTE YOUR CODE HERE]\n```\n\nProvide:\n1. Purpose and functionality\n2. Input parameters and types\n3. Return values and types\n4. Key logic or algorithms used\n5. Dependencies or requirements",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Based on this code analysis: {{output_2}}\n\nGenerate comprehensive JSDoc/docstring comments including:\n- Function description\n- @param tags with types and descriptions\n- @returns tag with type and description\n- @example with usage examples\n- @throws for potential errors",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 2,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Create user-friendly API documentation from:\n- Code analysis: {{output_2}}\n- Technical docs: {{output_3}}\n\nWrite markdown documentation that includes usage examples, common use cases, and troubleshooting tips.",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 3,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
    ],
    variables: []
  },

  {
    name: "A/B Testing Copy Creator",
    description: "Generate multiple variations of marketing copy for A/B testing",
    category: "marketing",
    difficulty: "beginner",
    tags: ["ab-testing", "copy", "marketing", "variations", "optimization"],
    estimatedTime: "8 mins",
    isOfficial: true,
    cells: [
      {
        id: uuidv4(),
        type: "markdown",
        content: "# A/B Testing Copy Creator\n\nGenerate multiple variations of marketing copy optimized for different psychological triggers and testing.",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Analyze this original marketing copy and identify key elements:\n\n[PASTE YOUR ORIGINAL COPY HERE]\n\nIdentify:\n1. Main value proposition\n2. Target audience\n3. Call-to-action\n4. Emotional triggers used\n5. Key benefits highlighted",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Based on this analysis: {{output_2}}\n\nCreate 3 distinct variations focusing on different psychological triggers:\n1. Version A: Fear of missing out (urgency/scarcity)\n2. Version B: Social proof and trust\n3. Version C: Clear value and rational benefits\n\nKeep the same length and format as the original.",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 2,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Create A/B testing hypotheses for each variation:\n- Original analysis: {{output_2}}\n- Copy variations: {{output_3}}\n\nFor each version, provide:\n1. Testing hypothesis\n2. Expected outcome\n3. Key metrics to measure\n4. Recommended test duration",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 3,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
    ],
    variables: []
  },

  {
    name: "Email Campaign Optimizer",
    description: "Improve email open rates and click-through rates with AI optimization",
    category: "marketing",
    difficulty: "intermediate",
    tags: ["email", "campaign", "optimization", "subject-lines", "ctr"],
    estimatedTime: "10 mins",
    isOfficial: true,
    cells: [
      {
        id: uuidv4(),
        type: "markdown",
        content: "# Email Campaign Optimizer\n\nOptimize email campaigns for better open rates, click-through rates, and conversions.",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Analyze this email campaign and identify optimization opportunities:\n\n[PASTE EMAIL CONTENT HERE]\n\nAssess:\n1. Subject line effectiveness\n2. Email structure and flow\n3. Call-to-action clarity\n4. Personalization opportunities\n5. Mobile-friendliness",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Based on this analysis: {{output_2}}\n\nGenerate 5 improved subject line variations that:\n- Create urgency or curiosity\n- Are personalized and relevant\n- Avoid spam trigger words\n- Are optimized for mobile preview\n- Test different emotional appeals",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 2,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Create an optimized email version incorporating:\n- Analysis insights: {{output_2}}\n- Best subject lines: {{output_3}}\n\nImprove:\n- Opening hook\n- Value proposition clarity\n- Call-to-action placement and wording\n- Overall readability and flow",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 3,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
    ],
    variables: []
  },

  {
    name: "Technical Writing Assistant",
    description: "Transform complex technical concepts into clear, accessible documentation",
    category: "content",
    difficulty: "advanced",
    tags: ["technical-writing", "documentation", "clarity", "communication"],
    estimatedTime: "15 mins",
    isOfficial: true,
    cells: [
      {
        id: uuidv4(),
        type: "markdown",
        content: "# Technical Writing Assistant\n\nTransform complex technical concepts into clear, accessible documentation for different audiences.",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Analyze this technical content and identify complexity issues:\n\n[PASTE TECHNICAL CONTENT HERE]\n\nAssess:\n1. Technical jargon that needs explanation\n2. Complex concepts that need breaking down\n3. Missing context or background\n4. Audience appropriateness\n5. Structure and organization",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Based on this analysis: {{output_2}}\n\nRewrite the content for a general business audience:\n- Replace jargon with plain language\n- Add context and background\n- Use analogies for complex concepts\n- Improve structure and flow\n- Include practical implications",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 2,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Create supporting materials from the rewritten content: {{output_3}}\n\nGenerate:\n1. Executive summary (100 words)\n2. Key takeaways bullet points\n3. Glossary of remaining technical terms\n4. FAQ section for common questions\n5. Next steps or action items",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 3,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
    ],
    variables: []
  },

  {
    name: "Social Media Strategy Builder",
    description: "Create comprehensive social media strategy and content calendar",
    category: "marketing",
    difficulty: "intermediate",
    tags: ["social-media", "strategy", "content-calendar", "engagement"],
    estimatedTime: "12 mins",
    isOfficial: true,
    cells: [
      {
        id: uuidv4(),
        type: "markdown",
        content: "# Social Media Strategy Builder\n\nDevelop a comprehensive social media strategy with content themes and posting calendar.",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Analyze this business/brand and develop social media strategy:\n\n[DESCRIBE YOUR BUSINESS/BRAND HERE]\n\nDefine:\n1. Target audience demographics and interests\n2. Brand voice and personality\n3. Key content themes and topics\n4. Platform-specific strategies\n5. Engagement goals and KPIs",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Based on this strategy: {{output_2}}\n\nCreate a 4-week content calendar with:\n- 20 post ideas across different content types\n- Platform-specific adaptations\n- Optimal posting times\n- Hashtag strategies\n- Mix of promotional, educational, and entertaining content",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 2,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: uuidv4(),
        type: "prompt",
        content: "Generate engagement tactics from:\n- Strategy: {{output_2}}\n- Content calendar: {{output_3}}\n\nCreate:\n1. Community management guidelines\n2. User-generated content campaigns\n3. Influencer collaboration ideas\n4. Engagement measurement plan\n5. Crisis communication procedures",
        outputs: [],
        executionState: "idle",
        executionCount: null,
        metadata: {},
        position: 3,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
    ],
    variables: []
  }
];

export async function seedTemplates(): Promise<void> {
  const templateService = new TemplateService();
  
  console.log('🌱 Starting template seeding...');
  
  try {
    // Check if templates already exist
    const existingTemplates = await templateService.getTemplates({ limit: 1 });
    
    if (existingTemplates.length > 0) {
      console.log('📚 Templates already exist, skipping seed');
      return;
    }
    
    // Seed all templates
    for (const template of templates) {
      try {
        await templateService.createTemplate(template);
        console.log(`✅ Created template: ${template.name}`);
      } catch (error) {
        console.error(`❌ Failed to create template: ${template.name}`, error);
      }
    }
    
    console.log(`🎉 Successfully seeded ${templates.length} templates!`);
    
  } catch (error) {
    console.error('❌ Template seeding failed:', error);
  } finally {
    await templateService.close();
  }
}

// Run seeding if this file is executed directly
if (require.main === module) {
  seedTemplates().then(() => {
    console.log('Seeding complete');
    process.exit(0);
  }).catch((error) => {
    console.error('Seeding failed:', error);
    process.exit(1);
  });
}