function celebrateStyler(reason) {
  // Declare a fontStyle variable with default styles
  // WRITE YOUR CODE HERE
  const fontStyle = 'font-style: italic;';

  // Check if the reason is "birthday"
  // WRITE YOUR CODE HERE
  if (reason.includes('birthday')) {
    console.log('%cHappy birthday!', fontStyle);
  }

  // If reason is "champions", log a congrats message
  // WRITE YOUR CODE HERE
  if (reason.includes('champions')) {
    console.log('%cCongrats!', fontStyle);
  }

  // For any other reason, log a default message
  // WRITE YOUR CODE HERE
  console.log('Good job!', fontStyle);
}

celebrateStyler('birthday');
