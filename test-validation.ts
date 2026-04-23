/**
 * Test Script for Automated Dissertation Validation
 * Executes validation workflow and generates report
 */

import * as validation from './server/automatedValidation';

async function main() {
  console.log('='.repeat(80));
  console.log('AUTOMATED DISSERTATION VALIDATION');
  console.log('='.repeat(80));
  console.log('');
  
  const config = {
    epsilon: 0.1,
    adversarial_ratio: 0.3,
    epochs: 10
  };
  
  console.log('Configuration:');
  console.log(`  - Epsilon: ${config.epsilon}`);
  console.log(`  - Adversarial Ratio: ${(config.adversarial_ratio * 100).toFixed(0)}%`);
  console.log(`  - Training Epochs: ${config.epochs}`);
  console.log('');
  
  try {
    console.log('Starting validation workflow...');
    console.log('');
    
    const results = await validation.executeValidation(config);
    
    console.log('');
    console.log('='.repeat(80));
    console.log('VALIDATION COMPLETE');
    console.log('='.repeat(80));
    console.log('');
    
    const summary = validation.generateValidationSummary(results);
    console.log(summary);
    
    // Write summary to file
    const fs = await import('fs');
    const summaryPath = '/home/ubuntu/validation-summary.md';
    fs.writeFileSync(summaryPath, summary);
    console.log(`\nValidation summary saved to: ${summaryPath}`);
    
  } catch (error) {
    console.error('Validation failed:', error);
    process.exit(1);
  }
}

main();
