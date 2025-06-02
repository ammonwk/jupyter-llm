export const pythonExamples = {
  basicMath: `# Basic math operations
x = 10
y = 20
result = x + y
print(f"The sum of {x} and {y} is {result}")

# Store in notebook variables
notebook_vars['sum_result'] = result`,

  dataAnalysis: `# Import numpy for data analysis
import numpy as np

# Create some sample data
data = np.random.randn(100)
mean = np.mean(data)
std = np.std(data)

print(f"Mean: {mean:.2f}")
print(f"Std Dev: {std:.2f}")

# Store results
notebook_vars['data_mean'] = mean
notebook_vars['data_std'] = std`,

  usingVariables: `# Access variables from previous cells
if 'sum_result' in notebook_vars:
    previous_result = notebook_vars['sum_result']
    print(f"Previous result was: {previous_result}")
    
    # Do something with it
    doubled = previous_result * 2
    print(f"Doubled: {doubled}")
else:
    print("No previous result found")`,

  plotting: `# Create a simple plot
import matplotlib.pyplot as plt
import numpy as np

# Generate data
x = np.linspace(0, 10, 100)
y = np.sin(x)

# Create plot
plt.figure(figsize=(8, 4))
plt.plot(x, y)
plt.title('Sine Wave')
plt.xlabel('x')
plt.ylabel('sin(x)')
plt.grid(True)
plt.show()`,

  llmIntegration: `# Example: Process LLM output stored in variables
# Assuming an LLM response is stored in notebook_vars

if 'output_1' in notebook_vars:
    llm_response = notebook_vars['output_1']
    
    # Count words
    word_count = len(llm_response.split())
    
    # Extract numbers (if any)
    import re
    numbers = re.findall(r'\\d+', llm_response)
    
    print(f"LLM Response Stats:")
    print(f"- Word count: {word_count}")
    print(f"- Numbers found: {numbers}")
    
    # Store for next cell
    notebook_vars['llm_stats'] = {
        'word_count': word_count,
        'numbers': numbers
    }
else:
    print("No LLM output found in variables")`
};