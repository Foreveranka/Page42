# Page42 · 90-second storyboard

| Time | Screen direction | What to read |
| --- | --- | --- |
| 00–04 | Open on the product home page. | The question is whether a missing payment can hide behind matching totals. |
| 04–18 | Scroll to Verification preview. Hold on both counts and the green asset total. Run the selected example. | Both counts are 1,535. Asset totals match, yet verification fails. |
| 18–28 | Open the same example in Playground. Point to Unique keys and run the check. | 1,534 unique keys and 1,533 exact matches measure different things. |
| 28–35 | Expand the duplicate, then collapse it to reveal the missing payment. | One occurrence expected, two recorded. The transaction alert groups the same loss. |
| 35–42 | Select Missing transaction and verify again. Expand the first issue. | 1,532 rows remain. Three payment keys share one missing transaction hash. |
| 42–47 | Open Inspect operation on the recorded sample. | Ledger 6,217,204, operation 9, transaction status txSuccess. |
| 47–52 | Close the inspector. Select Fix scenario and rerun. | The clean sample passes. The reset only changes the Playground input. |
| 52–58 | Dissolve into the local command output. Run broken and fixed examples. | A separate processor that deduplicates by hash drops 485 operations. The corrected processor matches all 1,535. |
| 58–63 | Return to navigation and open Live. Enter 6456930 and 6456940. Click Verify on Testnet. | Start is inclusive. End is exclusive. Both fields are visible before submission. |
| 63–74 | Show the actual Testnet read and scroll to the report and local controls. | 10 linked headers, 445 transactions scanned, 18 payments expected, recorded and matched. |
| 74–82 | Select Simulate missing transaction. Expand the transaction issue, then collapse it. | Simulated omission. 18 expected, 17 recorded. The missing transaction and payment refer to the same local removal. |
| 82–90 | Restore Horizon rows, hold on PASS and scroll up to show the interval. | All 18 match again. End on the verified result with a short fade. |

The recording uses a 1920 × 1080 browser viewport. The pointer ring marks browser input. The CLI insert shows stdout from the two commands executed during capture. The Live result is specific to the displayed range and fetch time.
