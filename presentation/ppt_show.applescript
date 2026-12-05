on run argv
	set thePath to item 1 of argv
	set rpt to ""
	with timeout of 240 seconds
		tell application "Microsoft PowerPoint"
			launch
			open POSIX file thePath
			delay 5
			set pres to active presentation
			set slideTotal to count of slides of pres
			set rpt to rpt & "slides=" & slideTotal & linefeed
			set playedCount to 0
			try
				set ssWin to run slide show (slide show settings of pres)
				delay 4
				set ssView to slideshow view of ssWin
				set rpt to rpt & "slide_show_started: position=" & (current show position of ssView) & " state=" & ((slide state of ssView) as string) & linefeed
				repeat with k from 1 to slideTotal
					set nextCalls to 0
					repeat while (current show position of ssView) < k and nextCalls < 12
						go to next slide ssView
						set nextCalls to nextCalls + 1
						delay 0.9
					end repeat
					set posNow to current show position of ssView
					try
						set theSlide to slide k of pres
						set audioShape to missing value
						repeat with j from 1 to (count of shapes of theSlide)
							if (name of shape j of theSlide) starts with "Narration" then set audioShape to shape j of theSlide
						end repeat
						set thePlayer to get player from ssView for audioShape
						play player thePlayer
						delay 0.7
						set s1 to (player state of thePlayer) as string
						set p1 to current position of thePlayer
						delay 0.7
						set s2 to (player state of thePlayer) as string
						set p2 to current position of thePlayer
						stop player thePlayer
						delay 0.3
						if s2 contains "playing" and p2 > p1 then set playedCount to playedCount + 1
						set rpt to rpt & "slide " & k & ": next_commands=" & nextCalls & " show_position=" & posNow & " player " & s1 & " at " & p1 & " ms, then " & s2 & " at " & p2 & " ms; after stop: " & ((player state of thePlayer) as string) & linefeed
					on error errMsg number errNum
						set rpt to rpt & "slide " & k & ": next_commands=" & nextCalls & " show_position=" & posNow & " player_error: " & errMsg & " (" & errNum & ")" & linefeed
					end try
				end repeat
				exit slide show ssView
				delay 1
				set rpt to rpt & "slide_show_exited; players_that_advanced=" & playedCount & linefeed
			on error errMsg number errNum
				set rpt to rpt & "slide_show_error: " & errMsg & " (" & errNum & ")" & linefeed
			end try
			close pres saving no
			set rpt to rpt & "closed_without_saving; presentations_open=" & (count of presentations) & linefeed
		end tell
	end timeout
	return rpt
end run
