# Dr. SIEM Showcase Video Script

Target length: 90 seconds  
Format: 1920x1080, 30 fps  
Remotion composition: `DrSiemShowcase`

## 0:00-0:12 - Opening

Voiceover:  
Dr. SIEM is a multi-agent assistant for SIEM detection engineering. It helps analysts move from intent, threat intelligence, or existing rules into usable detection logic without jumping between tools.

On screen:  
Brand mark, headline, chat prompt, and example request: "Generate a Sigma rule for suspicious PowerShell downloads."

## 0:12-0:19 - Orchestrator

Voiceover:  
One chat orchestrates the workflow. The app routes each request to a specialized sub-agent, keeps the task inside the detection-engineering domain, and makes each step reviewable.

On screen:  
Orchestrator connected to Rule Generator, Translator, TTP Mapper, CTI Analyst, and Optimizer.

## 0:19-0:33 - Rule Generator Agent

Voiceover:  
The Rule Generator turns a plain-language security objective into a Sigma detection. It searches MITRE ATT&CK context, adds relevant technique details, and validates the rule before returning it.

On screen:  
`getTechnique` tool search, ATT&CK result, and a validated Sigma rule preview.

## 0:33-0:47 - Translator Agent

Voiceover:  
The Translator converts Sigma into the SIEM language your team runs in production, including Splunk SPL and QRadar AQL, while preserving the detection logic.

On screen:  
`translateSigmaToSplunk` tool call and a Splunk SPL output preview.

## 0:47-1:01 - TTP Mapping Agent

Voiceover:  
The TTP Mapping agent analyzes a Sigma, SPL, or AQL rule and maps it to MITRE ATT&CK tactic, technique ID, and technique name, so coverage is easier to explain and review.

On screen:  
ATT&CK search for PowerShell command execution and `T1059.001: PowerShell`.

## 1:01-1:15 - CTI Analyst Agent

Voiceover:  
The CTI Analyst reads threat reports, IOC lists, and unstructured intelligence. It fetches source material, extracts behaviors and indicators, and turns them into actionable detection logic.

On screen:  
`fetchCtiUrl` tool call, parsed campaign behavior, and Sigma draft output.

## 1:15-1:29 - Optimizer Agent

Voiceover:  
The Optimizer compares similar rules for redundancy, coverage, performance, and false positives. It helps teams decide whether to keep, merge, or retire overlapping detections.

On screen:  
Rule comparison summary with similarity score and merge recommendation.

## 1:29-1:30 - Closing

Voiceover:  
Dr. SIEM. Create, translate, map, and optimize detection rules from one workflow.

On screen:  
Dr. SIEM logo and final capability tags.
