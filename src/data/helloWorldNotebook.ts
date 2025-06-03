import type { Cell } from '../types/notebook';

export const helloWorldCells: Cell[] = [
  {
    id: 'hello-1',
    type: 'markdown',
    content: `# 🚀 Welcome to Jupyter LLM - AI-Powered Notebooks

Welcome! This interactive notebook will show you how to combine **AI prompts**, **Python code**, and **rich documentation** into powerful workflows.

## What makes this special?

Unlike traditional Jupyter notebooks, here you can:
- 🤖 **Chain AI prompts** - Each prompt can reference outputs from previous cells
- 🐍 **Mix Python with AI** - Use code to process data, then AI to analyze it
- 📊 **Build workflows** - Create reusable pipelines for complex tasks
- 🔄 **Version control** - Track changes and collaborate on prompts

Let's explore with a practical example: **Analyzing Product Reviews** 📱`,
    outputs: [],
    executionState: 'idle',
    executionCount: null,
    metadata: {},
    position: 0,
    createdAt: Date.now() - 1000000,
    updatedAt: Date.now() - 1000000,
  },
  {
    id: 'hello-2',
    type: 'markdown',
    content: `## Step 1: Understanding AI Prompts

Below is your first **AI prompt cell**. Click the ▶️ **Run** button to see it in action!

> 💡 **Tip**: You can edit any cell by clicking on it. Try changing the review text after running it once!`,
    outputs: [],
    executionState: 'idle',
    executionCount: null,
    metadata: {},
    position: 1,
    createdAt: Date.now() - 950000,
    updatedAt: Date.now() - 950000,
  },
  {
    id: 'hello-3',
    type: 'prompt',
    content: `Extract the main sentiment and key points from this product review:

"Just got the new SmartPhone X and I'm blown away! The camera is absolutely incredible - night mode photos look like they were taken in daylight. Battery easily lasts all day even with heavy use. The only downside is the price - it's quite expensive at $999. Also, the phone is a bit slippery without a case. Overall though, I'd definitely recommend it to anyone looking for a premium smartphone experience."

Format your response as:
- Overall Sentiment: [positive/negative/mixed]
- Key Strengths: [bullet points]
- Key Weaknesses: [bullet points]
- Rating: [out of 5 stars]`,
    outputs: [],
    executionState: 'idle',
    executionCount: null,
    metadata: {},
    position: 2,
    createdAt: Date.now() - 900000,
    updatedAt: Date.now() - 900000,
  },
  {
    id: 'hello-4',
    type: 'markdown',
    content: `## Step 2: Using Variables to Chain Prompts

Notice the output above? It's now stored in a variable called \`output_3\`. We can reference this in our next prompt using \`{{output_3}}\`.

This is where the magic happens - you can build complex workflows by chaining prompts together! 🔗`,
    outputs: [],
    executionState: 'idle',
    executionCount: null,
    metadata: {},
    position: 3,
    createdAt: Date.now() - 850000,
    updatedAt: Date.now() - 850000,
  },
  {
    id: 'hello-5',
    type: 'prompt',
    content: `Based on the review analysis:
{{extract_the_main_3}}

Write a brief response to this customer that:
1. Thanks them for their feedback
2. Acknowledges both their positive points and concerns
3. Provides a helpful tip about the slippery phone issue
4. Maintains a professional but friendly tone

Keep it under 100 words.`,
    outputs: [],
    executionState: 'idle',
    executionCount: null,
    metadata: {},
    position: 4,
    createdAt: Date.now() - 800000,
    updatedAt: Date.now() - 800000,
  },
  {
    id: 'hello-6',
    type: 'markdown',
    content: `## Step 3: Adding Python for Data Processing

Now let's see how Python fits into the workflow. We can use code to process data before or after AI analysis.

> 🐍 **Note**: Python runs directly in your browser - no server setup needed!`,
    outputs: [],
    executionState: 'idle',
    executionCount: null,
    metadata: {},
    position: 5,
    createdAt: Date.now() - 750000,
    updatedAt: Date.now() - 750000,
  },
  {
    id: 'hello-7',
    type: 'code',
    content: `# Let's analyze multiple reviews at once
reviews = [
    {"id": 1, "text": "Amazing phone! Best camera ever.", "rating": 5},
    {"id": 2, "text": "Too expensive for what you get.", "rating": 2},
    {"id": 3, "text": "Good phone but battery could be better.", "rating": 4},
    {"id": 4, "text": "Perfect for photography enthusiasts!", "rating": 5},
    {"id": 5, "text": "Slippery design, needs a case immediately.", "rating": 3}
]

# Calculate average rating
avg_rating = sum(r['rating'] for r in reviews) / len(reviews)
print(f"Average Rating: {avg_rating:.1f}/5.0")

# Find common themes
print("Review Summary:")
print(f"- Total Reviews: {len(reviews)}")
print(f"- 5-star reviews: {sum(1 for r in reviews if r['rating'] == 5)}")
print(f"- Lowest rating: {min(r['rating'] for r in reviews)}")

# Store for next cell
review_summary = f"Average rating: {avg_rating:.1f}/5 from {len(reviews)} reviews"`,
    outputs: [],
    executionState: 'idle',
    executionCount: null,
    metadata: {},
    position: 6,
    createdAt: Date.now() - 700000,
    updatedAt: Date.now() - 700000,
  },
  {
    id: 'hello-8',
    type: 'markdown',
    content: `## Step 4: Combining Everything

Now we'll use both the Python analysis and AI to create a comprehensive report. Notice how we can reference both \`review_summary\` (from Python) and previous AI outputs!`,
    outputs: [],
    executionState: 'idle',
    executionCount: null,
    metadata: {},
    position: 7,
    createdAt: Date.now() - 650000,
    updatedAt: Date.now() - 650000,
  },
  {
    id: 'hello-9',
    type: 'prompt',
    content: `Create a product manager briefing based on:

Customer Review Analysis: {{extract_the_main_3}}
Statistical Summary: {{review_summary}}

Generate a concise executive summary that includes:
1. Overall product reception
2. Top 3 action items for the product team
3. Recommended pricing strategy based on feedback
4. One creative marketing angle based on strengths

Format as a professional briefing memo.`,
    outputs: [],
    executionState: 'idle',
    executionCount: null,
    metadata: {},
    position: 8,
    createdAt: Date.now() - 600000,
    updatedAt: Date.now() - 600000,
  },
  {
    id: 'hello-10',
    type: 'markdown',
    content: `## 🎉 Congratulations!

You've just built your first AI-powered analysis pipeline! You've learned how to:

✅ Write and execute AI prompts  
✅ Chain prompts using variables  
✅ Process data with Python  
✅ Combine code and AI for powerful workflows  

## What's Next?

### 🚀 Ready to create your own workflows?

**[Create Free Account](/)** to:
- 💾 Save unlimited notebooks
- 🌐 Share your workflows with others
- 📊 Access advanced analytics
- 🎨 Use pre-built templates
- 🔄 Version control for your prompts

### 💡 Ideas to Try:

1. **Content Creation**: Chain prompts to research → outline → write → edit
2. **Data Analysis**: Use Python to clean data → AI to find insights → generate reports
3. **Code Generation**: Describe requirements → generate code → test → document
4. **Research Assistant**: Gather information → summarize → analyze → synthesize

### 🎯 Pro Tips:

- **Variables**: Any cell output is automatically saved as \`output_[cell_number]\`
- **Iteration**: Edit and re-run cells to refine your results
- **Templates**: Check out our Examples library for more workflow ideas
- **Keyboard Shortcuts**: Press \`??\` to see all shortcuts

---

*This notebook resets when you refresh the page. Create an account to save your work!*`,
    outputs: [],
    executionState: 'idle',
    executionCount: null,
    metadata: {},
    position: 9,
    createdAt: Date.now() - 550000,
    updatedAt: Date.now() - 550000,
  }
];

export const helloWorldNotebook = {
  name: 'Welcome to Jupyter LLM - Interactive Demo',
  description: 'Learn how to combine AI prompts, Python code, and rich documentation into powerful workflows',
  cells: helloWorldCells,
  variables: [],
  isPublic: true
};