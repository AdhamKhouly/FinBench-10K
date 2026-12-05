on run argv
	set thePath to item 1 of argv
	set rpt to ""
	with timeout of 120 seconds
		tell application "Microsoft PowerPoint"
			launch
			open POSIX file thePath
			delay 5
			set pres to active presentation
			set rpt to rpt & "app_version=" & (version as string) & linefeed
			set rpt to rpt & "name=" & (name of pres) & linefeed
			set slideTotal to count of slides of pres
			set rpt to rpt & "slides=" & slideTotal & linefeed
			set mediaTotal to 0
			set soundTotal to 0
			repeat with i from 1 to slideTotal
				set theSlide to slide i of pres
				set shpCount to count of shapes of theSlide
				set mediaCount to 0
				set mediaDesc to ""
				repeat with j from 1 to shpCount
					set theShape to shape j of theSlide
					set shpType to ""
					try
						set shpType to (shape type of theShape) as string
					end try
					if shpType contains "media" then
						set mediaCount to mediaCount + 1
						set medType to "?"
						try
							set medType to (media type of theShape) as string
						end try
						if medType contains "sound" then set soundTotal to soundTotal + 1
						set mediaDesc to mediaDesc & (name of theShape) & " [" & shpType & ", " & medType & "] "
					end if
				end repeat
				set mediaTotal to mediaTotal + mediaCount
				set effCount to "err"
				set effKinds to ""
				try
					set mainSeq to main sequence of timeline of theSlide
					set effCount to (count of effects of mainSeq) as string
				end try
				set seqCount to "err"
				set seqDesc to ""
				try
					set seqCount to (count of sequences of timeline of theSlide) as string
				end try
				try
					repeat with q from 1 to (count of sequences of timeline of theSlide)
						set theSeq to sequence q of timeline of theSlide
						set fxCount to count of effects of theSeq
						set seqDesc to seqDesc & "seq " & q & " effects=" & fxCount & ": "
						repeat with e from 1 to fxCount
							set fx to effect e of theSeq
							try
								set seqDesc to seqDesc & ((animation effect type of fx) as string)
							end try
							try
								set seqDesc to seqDesc & " on '" & (name of shape of fx) & "'"
							end try
							set seqDesc to seqDesc & "; "
						end repeat
					end repeat
				on error errMsg
					set seqDesc to seqDesc & "(error: " & errMsg & ")"
				end try
				set mainKinds to ""
				try
					set fx to effect 1 of main sequence of timeline of theSlide
					set mainKinds to (animation effect type of fx) as string
				end try
				set transName to "err"
				try
					set transName to (entry effect of slide show transition of theSlide) as string
				end try
				set notesLen to "err"
				try
					set notesLen to (count of words of ((content of text range of text frame of shape 2 of notes page of theSlide) as string)) as string
				on error
					try
						set notesLen to (count of words of ((content of text range of text frame of place holder 2 of notes page of theSlide) as string)) as string
					end try
				end try
				set rpt to rpt & "slide " & i & ": shapes=" & shpCount & " media=" & mediaCount & " main_effects=" & effCount & " first_main_effect=" & mainKinds & " interactive_sequences=" & seqCount & " {" & seqDesc & "} transition=" & transName & " notes_words=" & notesLen & " | " & mediaDesc & linefeed
			end repeat
			set rpt to rpt & "media_total=" & mediaTotal & " sound_total=" & soundTotal & linefeed
		end tell
	end timeout
	return rpt
end run
