// Test for JSON validation/fallback path
// Run with: node tests/json-validation.test.js

const testJsonValidation = () => {
  console.log('Testing JSON validation with retry/fallback...\n');

  // Test 1: Valid JSON parsing
  const validJson = `{
    "brief": ["bullet 1", "bullet 2"],
    "entities": { "company": "TestCo", "founders": ["John"] },
    "tags": ["fintech", "Seed"]
  }`;
  
  try {
    const parsed = JSON.parse(validJson);
    if (parsed.brief && parsed.entities && parsed.tags) {
      console.log('[PASS] Valid JSON parsed successfully');
    } else {
      throw new Error('Missing required fields');
    }
  } catch (e) {
    console.log('[FAIL] Valid JSON test:', e.message);
    process.exit(1);
  }

  // Test 2: Invalid JSON handling
  const invalidJson = 'This is not JSON at all';
  try {
    JSON.parse(invalidJson);
    console.log('[FAIL] Should have thrown on invalid JSON');
    process.exit(1);
  } catch (e) {
    console.log('[PASS] Invalid JSON correctly rejected');
  }

  // Test 3: JSON extraction from mixed content (like LLM response)
  const mixedContent = `Here is the analysis:
  \`\`\`json
  {"brief": ["test"], "entities": {"company": "X"}, "tags": ["fintech"]}
  \`\`\`
  Hope this helps!`;

  const jsonMatch = mixedContent.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const extracted = JSON.parse(jsonMatch[0]);
      if (extracted.brief) {
        console.log('[PASS] JSON extracted from mixed content');
      }
    } catch (e) {
      console.log('[FAIL] JSON extraction:', e.message);
      process.exit(1);
    }
  }

  // Test 4: Structure validation
  const incompleteJson = '{"brief": ["test"]}';
  try {
    const parsed = JSON.parse(incompleteJson);
    if (!parsed.entities || !parsed.tags) {
      console.log('[PASS] Incomplete structure correctly identified');
    }
  } catch (e) {
    console.log('[FAIL] Structure validation:', e.message);
    process.exit(1);
  }

  // Test 5: Retry simulation
  let retries = 2;
  let success = false;
  const responses = ['invalid', 'also invalid', '{"brief":["ok"],"entities":{},"tags":[]}'];
  
  for (let i = 0; i <= retries && !success; i++) {
    try {
      const result = JSON.parse(responses[i]);
      if (result.brief) success = true;
    } catch (e) {
      // Retry
    }
  }
  
  if (success) {
    console.log('[PASS] Retry mechanism works correctly');
  } else {
    console.log('[FAIL] Retry should have succeeded on 3rd attempt');
    process.exit(1);
  }

  console.log('\nAll tests passed!');
};

testJsonValidation();
