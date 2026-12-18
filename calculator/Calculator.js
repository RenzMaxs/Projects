let calculation = demoStorage.read('calculation') || '';

// Display the calculation when the page first loads.
displayCalculation();

function updateCalculation(value) {
  calculation += value;

  // Display the calculation on the page
  // instead of console.log
  displayCalculation();

  demoStorage.save('calculation', calculation);
}

function displayCalculation() {
  document.querySelector('.js-calculation')
    .textContent = calculation || '0';
}
function solveCalculation() {
  // The keypad uses spaces around each operator, preserving negative results.
  const parts = String(calculation).trim().split(/\s+/);
  const number = /^-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  if (!number.test(parts[0]) || parts.length % 2 === 0) {
    showInputError();
    return;
  }
  let total = 0;
  let term = Number(parts[0]);
  for (let i = 1; i < parts.length; i += 2) {
    const operator = parts[i];
    if (!number.test(parts[i+1])) { showInputError(); return; }
    const value = Number(parts[i+1]);
    switch (operator) {
      case '*': term *= value; break;
      case '/': term /= value; break;
      case '+': total += term; term = value; break;
      case '-': total += term; term = -value; break;
      default: showInputError(); return;
    }
  }
  const result = total + term;
  if (!Number.isFinite(result)) { showInputError(); return; }
  calculation = String(result);
  displayCalculation();
  demoStorage.save('calculation', calculation);
}

function showInputError() {
  document.querySelector('.js-calculation').textContent = 'Check input';
}
