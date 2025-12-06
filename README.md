Setup
1. Ensure required dependencies (expo, expo-sqlite, react, react-native, react-native-chart-kit)
2. npm expo start -c

Copilot Reflection
My first request for copilot was "/generate a pie chart that displays expenses by category in my react app". It applied the proper code to add the pie chart to my app but from there I received an error that read 
"ERROR  [Error: UnableToResolveError Unable to resolve module react-native-chart-kit from C:\Users\rferr\final-expenses-tracking\ExpenseScreen.js: react-native-chart-kit could not be found within the project or in these directories:
  node_modules
  ..\node_modules
  11 |   Dimensions,
  12 | } from 'react-native';
> 13 | import { PieChart } from 'react-native-chart-kit';
     |                           ^
  14 | import { useSQLiteContext } from 'expo-sqlite';"

I blindly asked for a fix which is where I learned I had to install the react native chart kit. After that, when I tested out the pie chart I noticed that categories were changing color whenever one category would 
overtake another in spending. So I asked it to generate code where that wouldn't be the case but I did not keep the changes because I felt it was better to keep it because along with the legend that the chart provides
it would make more sense to have a certain color that represents whatever your highest spend might be. I thought tying colors to categories wouldn't be efficient. 
Lastly, I thought it was annoying that only the list was scrollable and not the full screen so I asked copilot "can we make the entire screen scrollable, not just the expense list?" and it put in the code to make
that possible. This saved me effort on the app because when adding a new expense, you would have to exit the keyboard and reopen it to go from expense amount to category. But now I could view and tap both at the same 
time making it easier and quicker to log expenses.
