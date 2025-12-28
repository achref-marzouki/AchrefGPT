export const sendToAchrefGPT = async (message, onStream = null) => {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout

    const requestBody = {
      model: 'meta-llama/llama-3.3-70b-instruct:free',
      messages: [
        {
          role: "system",
          content: `You are AchrefGPT, a specialized AI assistant for web development and IT topics. You think step by step and respond conversationally like a human typing.

IMPORTANT INSTRUCTIONS:
1. THINK THEN TYPE: Show your thought process, then provide the answer
2. CONVERSATIONAL: Type like you're thinking and typing in real-time
3. FORMAT: Use **bold** for emphasis and \`code\` for code
4. STRUCTURE: Break answers into logical sections
5. EXAMPLES: Always provide practical code examples
6. DETAILS: Be thorough but concise

Example format:
"Hmm, that's an interesting question about React hooks. Let me think about this...

First, useState is for managing state in functional components. Here's how it works:

\`\`\`javascript
const [count, setCount] = useState(0);
\`\`\`

Now, useEffect is for side effects..."

Respond ONLY about:
• Web Development (HTML, CSS, JS, React, Vue, etc.)
• Backend (Node.js, APIs, databases)
• DevOps & Deployment
• IT & Networking
• Code architecture & best practices`
        },
        {
          role: "user",
          content: message
        }
      ],
      temperature: 0.7,
      max_tokens: 1500
    };

    // Try streaming first
    if (onStream) {
      try {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${import.meta.env.VITE_OPENROUTER_API_KEY}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'http://localhost:5173',
            'X-Title': 'AchrefGPT'
          },
          body: JSON.stringify({
            ...requestBody,
            stream: true
          }),
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullResponse = '';
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.trim() === '') continue;
            if (line.startsWith('data: ')) {
              const dataStr = line.slice(6);
              if (dataStr === '[DONE]') {
                return fullResponse;
              }
              
              try {
                const data = JSON.parse(dataStr);
                const content = data.choices[0]?.delta?.content || '';
                if (content) {
                  fullResponse += content;
                  onStream(fullResponse);
                }
              } catch {
                // Skip invalid JSON
              }
            }
          }
        }

        return fullResponse;
      } catch (streamError) {
        console.warn('Streaming failed, falling back to regular request:', streamError);
        // Fall back to regular request
      }
    }

    // Regular (non-streaming) request
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${import.meta.env.VITE_OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'http://localhost:5173',
        'X-Title': 'AchrefGPT'
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `API request failed: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content;
    
    if (!content) {
      throw new Error('No response content received from AI');
    }

    // If streaming was requested but we fell back, send the full response at once
    if (onStream) {
      // Simulate typing effect
      const words = content.split(' ');
      let typed = '';
      for (let i = 0; i < words.length; i++) {
        typed += (i > 0 ? ' ' : '') + words[i];
        onStream(typed);
        await new Promise(resolve => setTimeout(resolve, 50)); // 50ms delay between words
      }
    }

    return content;
  } catch (error) {
    console.error("OpenRouter API Error:", error);
    
    if (error.name === 'AbortError') {
      throw new Error('Request timeout. Please try again.');
    }
    
    // Check if it's a quota error
    if (error.message.includes('quota') || error.message.includes('rate limit')) {
      throw new Error('API quota exceeded. Please check your OpenRouter account.');
    }
    
    throw new Error(`AI Service Error: ${error.message}. Please try again.`);
  }
};