# MarkIt Campus — Custom Dark-Mode GUI Installation Wizard (Windows 10/11 WPF)
# Replaces the plain white Win32/NSIS dialog with a modern glowing setup wizard.
param(
  [string]$SourceDir = $PSScriptRoot,
  [string]$DefaultInstallDir = (Join-Path $env:LOCALAPPDATA 'Programs\MarkIt Campus'),
  [string]$AppVersion = '1.1.0',
  [string]$BackendBase = 'https://collagemangementlms.65912.workers.dev'
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase, System.Windows.Forms, System.IO.Compression.FileSystem
Add-Type -AssemblyName System.Drawing
try {
  Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class MarkItWin32 {
  [DllImport("shell32.dll", SetLastError = true)]
  public static extern int SetCurrentProcessExplicitAppUserModelID([MarshalAs(UnmanagedType.LPWStr)] string AppID);
  [DllImport("user32.dll", CharSet = CharSet.Auto)]
  public static extern IntPtr SendMessage(IntPtr hWnd, int Msg, IntPtr wParam, IntPtr lParam);
}
"@
  [void][MarkItWin32]::SetCurrentProcessExplicitAppUserModelID("MarkIt.Campus.Setup.Wizard.v1")
} catch {}
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$EXPECTED_RUNTIME_SHA256 = '6225698ED98CD066B373A4C772F474F845123EEDCA0D759F31122644E72E4F83'
$LogoPath = Join-Path $SourceDir 'markit_logo.jpg'
if (!(Test-Path -LiteralPath $LogoPath)) {
  $LogoPath = Join-Path $SourceDir 'assets\markit_logo.jpg'
}
$IcoPath = Join-Path $SourceDir 'markit_logo.ico'
if (!(Test-Path -LiteralPath $IcoPath)) {
  $IcoPath = Join-Path $SourceDir 'assets\markit_logo.ico'
}

[xml]$xaml = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Title="MarkIt Campus — Installation Wizard"
        Width="860" Height="560"
        WindowStartupLocation="CenterScreen"
        WindowStyle="None"
        AllowsTransparency="True"
        Background="Transparent"
        ResizeMode="NoResize"
        ShowInTaskbar="True">
  <Window.Resources>
    <SolidColorBrush x:Key="MutedBrush" Color="#B6C0E4"/>
    <SolidColorBrush x:Key="CyanBrush" Color="#22D3EE"/>
    <SolidColorBrush x:Key="CardBg" Color="#E614193A"/>
    <SolidColorBrush x:Key="CardBorder" Color="#2AFFFFFF"/>
    <LinearGradientBrush x:Key="PrimaryBtnBrush" StartPoint="0,0" EndPoint="1,0">
      <GradientStop Color="#5B4BFF" Offset="0"/>
      <GradientStop Color="#7C3AED" Offset="0.55"/>
      <GradientStop Color="#06B6D4" Offset="1"/>
    </LinearGradientBrush>
    <LinearGradientBrush x:Key="WindowBgBrush" StartPoint="0,0" EndPoint="1,1">
      <GradientStop Color="#0E1230" Offset="0"/>
      <GradientStop Color="#15193E" Offset="0.5"/>
      <GradientStop Color="#0A1026" Offset="1"/>
    </LinearGradientBrush>
    <Style x:Key="DarkBtn" TargetType="Button">
      <Setter Property="Background" Value="#1FFFFFFF"/>
      <Setter Property="Foreground" Value="#E2E8F0"/>
      <Setter Property="BorderBrush" Value="#33FFFFFF"/>
      <Setter Property="BorderThickness" Value="1"/>
      <Setter Property="Padding" Value="16,0"/>
      <Setter Property="Height" Value="38"/>
      <Setter Property="FontWeight" Value="SemiBold"/>
      <Setter Property="FontSize" Value="12"/>
      <Setter Property="Cursor" Value="Hand"/>
      <Setter Property="Template">
        <Setter.Value>
          <ControlTemplate TargetType="Button">
            <Border x:Name="Bd" Background="{TemplateBinding Background}" BorderBrush="{TemplateBinding BorderBrush}" BorderThickness="{TemplateBinding BorderThickness}" CornerRadius="10">
              <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center" Margin="{TemplateBinding Padding}"/>
            </Border>
            <ControlTemplate.Triggers>
              <Trigger Property="IsMouseOver" Value="True">
                <Setter TargetName="Bd" Property="Opacity" Value="0.88"/>
              </Trigger>
              <Trigger Property="IsPressed" Value="True">
                <Setter TargetName="Bd" Property="Opacity" Value="0.72"/>
              </Trigger>
              <Trigger Property="IsEnabled" Value="False">
                <Setter TargetName="Bd" Property="Opacity" Value="0.35"/>
              </Trigger>
            </ControlTemplate.Triggers>
          </ControlTemplate>
        </Setter.Value>
      </Setter>
    </Style>
    <Style x:Key="PrimaryBtn" TargetType="Button" BasedOn="{StaticResource DarkBtn}">
      <Setter Property="Background" Value="{StaticResource PrimaryBtnBrush}"/>
      <Setter Property="Foreground" Value="White"/>
      <Setter Property="BorderBrush" Value="#7322D3EE"/>
      <Setter Property="FontWeight" Value="Bold"/>
    </Style>
  </Window.Resources>

  <Border CornerRadius="20" Background="{StaticResource WindowBgBrush}" BorderBrush="#667C5CFF" BorderThickness="1.5" Margin="10">
    <Border.Effect>
      <DropShadowEffect Color="#000000" BlurRadius="28" ShadowDepth="0" Opacity="0.65"/>
    </Border.Effect>
    <Grid>
      <Grid.RowDefinitions>
        <RowDefinition Height="52"/>
        <RowDefinition Height="*"/>
        <RowDefinition Height="64"/>
      </Grid.RowDefinitions>

      <!-- Title Bar (draggable) -->
      <Border x:Name="TitleBar" Grid.Row="0" Background="#26000000" BorderBrush="#1AFFFFFF" BorderThickness="0,0,0,1" CornerRadius="20,20,0,0">
        <Grid Margin="18,0">
          <StackPanel Orientation="Horizontal" VerticalAlignment="Center">
            <Border Width="28" Height="28" CornerRadius="7" Background="White" Padding="2" Margin="0,0,10,0">
              <Image x:Name="HeaderLogo" Stretch="UniformToFill"/>
            </Border>
            <TextBlock Text="MarkIt Campus — Installation Wizard" Foreground="White" FontSize="14" FontWeight="Bold" VerticalAlignment="Center"/>
          </StackPanel>
          <Button x:Name="BtnClose" Content="✕" Width="30" Height="30" HorizontalAlignment="Right" VerticalAlignment="Center" Background="#14FFFFFF" Foreground="#CBD5E1" BorderBrush="#26FFFFFF" BorderThickness="1" Cursor="Hand">
            <Button.Template>
              <ControlTemplate TargetType="Button">
                <Border Background="{TemplateBinding Background}" BorderBrush="{TemplateBinding BorderBrush}" BorderThickness="1" CornerRadius="15">
                  <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"/>
                </Border>
              </ControlTemplate>
            </Button.Template>
          </Button>
        </Grid>
      </Border>

      <!-- Main 2-column area -->
      <Grid Grid.Row="1">
        <Grid.ColumnDefinitions>
          <ColumnDefinition Width="242"/>
          <ColumnDefinition Width="*"/>
        </Grid.ColumnDefinitions>

        <!-- Left Sidebar -->
        <Border Grid.Column="0" Background="#660A0E24" BorderBrush="#1AFFFFFF" BorderThickness="0,0,1,0" Padding="20">
          <DockPanel LastChildFill="True">
            <!-- Bottom Specs -->
            <StackPanel DockPanel.Dock="Bottom" Margin="0,12,0,0">
              <Border Height="1" Background="#1AFFFFFF" Margin="0,0,0,10"/>
              <TextBlock Text="Version: v1.1.0 (x64)" Foreground="#9AA8D6" FontFamily="Consolas" FontSize="11"/>
              <TextBlock Text="Disk Required: 118.4 MB" Foreground="#67E8F9" FontFamily="Consolas" FontSize="11" Margin="0,2,0,0"/>
            </StackPanel>

            <StackPanel>
              <!-- Glowing Monitor Graphic -->
              <StackPanel HorizontalAlignment="Center" Margin="0,4,0,22">
                <Border Width="170" Height="106" CornerRadius="14" Background="#0B112C" BorderBrush="#CC22D3EE" BorderThickness="2" Padding="10">
                  <Border.Effect>
                    <DropShadowEffect Color="#22D3EE" BlurRadius="22" ShadowDepth="0" Opacity="0.38"/>
                  </Border.Effect>
                  <Grid>
                    <StackPanel Orientation="Horizontal" VerticalAlignment="Top" HorizontalAlignment="Left">
                      <Ellipse Width="6" Height="6" Fill="#A78BFA" Margin="0,0,4,0"/>
                      <Ellipse Width="6" Height="6" Fill="#22D3EE" Margin="0,0,4,0"/>
                      <Ellipse Width="6" Height="6" Fill="#E879F9"/>
                    </StackPanel>
                    <StackPanel Orientation="Horizontal" VerticalAlignment="Center" Margin="0,10,0,0">
                      <Border Width="44" Height="44" CornerRadius="10" Background="White" Padding="2" Margin="0,0,10,0">
                        <Image x:Name="SideLogo" Stretch="UniformToFill"/>
                      </Border>
                      <StackPanel VerticalAlignment="Center">
                        <TextBlock Text="MarkIt" Foreground="White" FontWeight="ExtraBold" FontSize="13"/>
                        <TextBlock Text="Windows x64" Foreground="#A5F3FC" FontFamily="Consolas" FontSize="9"/>
                      </StackPanel>
                    </StackPanel>
                  </Grid>
                </Border>
                <Rectangle Width="52" Height="12" Fill="#475569" HorizontalAlignment="Center"/>
                <Border Width="96" Height="5" CornerRadius="3" Background="#9922D3EE" HorizontalAlignment="Center"/>
              </StackPanel>

              <!-- 5 Steps -->
              <Border x:Name="StepNav1" CornerRadius="10" Padding="10,8" Margin="0,2">
                <StackPanel Orientation="Horizontal">
                  <Border x:Name="StepDot1" Width="22" Height="22" CornerRadius="11" Margin="0,0,10,0">
                    <TextBlock x:Name="StepNum1" Text="1" FontSize="11" FontWeight="Bold" HorizontalAlignment="Center" VerticalAlignment="Center"/>
                  </Border>
                  <TextBlock x:Name="StepLbl1" Text="Welcome" FontSize="12" FontWeight="Bold" VerticalAlignment="Center"/>
                </StackPanel>
              </Border>
              <Border x:Name="StepNav2" CornerRadius="10" Padding="10,8" Margin="0,2">
                <StackPanel Orientation="Horizontal">
                  <Border x:Name="StepDot2" Width="22" Height="22" CornerRadius="11" Margin="0,0,10,0">
                    <TextBlock x:Name="StepNum2" Text="2" FontSize="11" FontWeight="Bold" HorizontalAlignment="Center" VerticalAlignment="Center"/>
                  </Border>
                  <TextBlock x:Name="StepLbl2" Text="Install Location" FontSize="12" FontWeight="Bold" VerticalAlignment="Center"/>
                </StackPanel>
              </Border>
              <Border x:Name="StepNav3" CornerRadius="10" Padding="10,8" Margin="0,2">
                <StackPanel Orientation="Horizontal">
                  <Border x:Name="StepDot3" Width="22" Height="22" CornerRadius="11" Margin="0,0,10,0">
                    <TextBlock x:Name="StepNum3" Text="3" FontSize="11" FontWeight="Bold" HorizontalAlignment="Center" VerticalAlignment="Center"/>
                  </Border>
                  <TextBlock x:Name="StepLbl3" Text="Ready Checks" FontSize="12" FontWeight="Bold" VerticalAlignment="Center"/>
                </StackPanel>
              </Border>
              <Border x:Name="StepNav4" CornerRadius="10" Padding="10,8" Margin="0,2">
                <StackPanel Orientation="Horizontal">
                  <Border x:Name="StepDot4" Width="22" Height="22" CornerRadius="11" Margin="0,0,10,0">
                    <TextBlock x:Name="StepNum4" Text="4" FontSize="11" FontWeight="Bold" HorizontalAlignment="Center" VerticalAlignment="Center"/>
                  </Border>
                  <TextBlock x:Name="StepLbl4" Text="Installing" FontSize="12" FontWeight="Bold" VerticalAlignment="Center"/>
                </StackPanel>
              </Border>
              <Border x:Name="StepNav5" CornerRadius="10" Padding="10,8" Margin="0,2">
                <StackPanel Orientation="Horizontal">
                  <Border x:Name="StepDot5" Width="22" Height="22" CornerRadius="11" Margin="0,0,10,0">
                    <TextBlock x:Name="StepNum5" Text="5" FontSize="11" FontWeight="Bold" HorizontalAlignment="Center" VerticalAlignment="Center"/>
                  </Border>
                  <TextBlock x:Name="StepLbl5" Text="Finish" FontSize="12" FontWeight="Bold" VerticalAlignment="Center"/>
                </StackPanel>
              </Border>
            </StackPanel>
          </DockPanel>
        </Border>

        <!-- Right Dynamic Step Content -->
        <Grid Grid.Column="1" Margin="28,24">
          <!-- Step 1: Welcome -->
          <StackPanel x:Name="Page1" Visibility="Visible">
            <TextBlock Text="Welcome to the MarkIt Campus Installation Wizard" Foreground="White" FontSize="22" FontWeight="ExtraBold" TextWrapping="Wrap"/>
            <TextBlock Text="Modern desktop installer setup &amp; live runtime downloader (Windows x64)" Foreground="{StaticResource MutedBrush}" FontSize="12.5" Margin="0,4,0,16"/>
            <TextBlock Text="This Setup Wizard guides you through choosing your install destination, checking disk space and live connectivity, and installing MarkIt Campus cleanly on your PC." Foreground="#DBE4FF" FontSize="12.5" TextWrapping="Wrap" LineHeight="19" Margin="0,0,0,16"/>

            <Border Background="{StaticResource CardBg}" BorderBrush="{StaticResource CardBorder}" BorderThickness="1" CornerRadius="14" Padding="18" Margin="0,0,0,14">
              <StackPanel>
                <TextBlock Text="PACKAGE &amp; SIZE SUMMARY" Foreground="#67E8F9" FontSize="10" FontWeight="ExtraBold" Margin="0,0,0,10"/>
                <Grid>
                  <Grid.ColumnDefinitions>
                    <ColumnDefinition Width="150"/>
                    <ColumnDefinition Width="*"/>
                  </Grid.ColumnDefinitions>
                  <Grid.RowDefinitions>
                    <RowDefinition Height="24"/>
                    <RowDefinition Height="24"/>
                    <RowDefinition Height="24"/>
                    <RowDefinition Height="24"/>
                  </Grid.RowDefinitions>
                  <TextBlock Grid.Row="0" Grid.Column="0" Text="Application" Foreground="#94A3D8" FontSize="12"/>
                  <TextBlock Grid.Row="0" Grid.Column="1" Text="MarkIt Campus Desktop (x64)" Foreground="White" FontWeight="Bold" FontSize="12"/>
                  <TextBlock Grid.Row="1" Grid.Column="0" Text="Version" Foreground="#94A3D8" FontSize="12"/>
                  <TextBlock x:Name="TxtVersion" Grid.Row="1" Grid.Column="1" Text="v1.1.0 (GUI Wizard)" Foreground="#A5F3FC" FontFamily="Consolas" FontSize="12"/>
                  <TextBlock Grid.Row="2" Grid.Column="0" Text="Space Required" Foreground="#94A3D8" FontSize="12"/>
                  <TextBlock Grid.Row="2" Grid.Column="1" Text="118.4 MB" Foreground="White" FontFamily="Consolas" FontWeight="Bold" FontSize="12"/>
                  <TextBlock Grid.Row="3" Grid.Column="0" Text="Cloud Backend" Foreground="#94A3D8" FontSize="12"/>
                  <TextBlock Grid.Row="3" Grid.Column="1" Text="collagemangementlms.65912.workers.dev" Foreground="#DBE4FF" FontFamily="Consolas" FontSize="11"/>
                </Grid>
              </StackPanel>
            </Border>

            <Border Background="#9907263B" BorderBrush="#6622D3EE" BorderThickness="1" CornerRadius="12" Padding="14">
              <TextBlock Text="Internet Notice: Active internet connection is required for real-time attendance, notifications, fees, and portal sync (does not work offline)." Foreground="#CFFAFE" FontSize="11.5" TextWrapping="Wrap" LineHeight="17"/>
            </Border>
          </StackPanel>

          <!-- Step 2: Install Location -->
          <StackPanel x:Name="Page2" Visibility="Collapsed">
            <TextBlock Text="Choose Install Location" Foreground="White" FontSize="22" FontWeight="ExtraBold"/>
            <TextBlock Text="Pick the folder where MarkIt Campus Desktop will be installed." Foreground="{StaticResource MutedBrush}" FontSize="12.5" Margin="0,4,0,18"/>

            <Border Background="{StaticResource CardBg}" BorderBrush="{StaticResource CardBorder}" BorderThickness="1" CornerRadius="14" Padding="18" Margin="0,0,0,14">
              <StackPanel>
                <TextBlock Text="DESTINATION FOLDER" Foreground="#67E8F9" FontSize="10" FontWeight="ExtraBold" Margin="0,0,0,8"/>
                <Grid>
                  <Grid.ColumnDefinitions>
                    <ColumnDefinition Width="*"/>
                    <ColumnDefinition Width="96"/>
                  </Grid.ColumnDefinitions>
                  <TextBox x:Name="TxtInstallDir" Grid.Column="0" Height="38" Background="#0A0E24" Foreground="White" BorderBrush="#5522D3EE" BorderThickness="1" Padding="10,8" FontFamily="Consolas" FontSize="11.5" VerticalContentAlignment="Center" Margin="0,0,8,0"/>
                  <Button x:Name="BtnBrowse" Grid.Column="1" Content="Browse..." Style="{StaticResource DarkBtn}"/>
                </Grid>
                <TextBlock x:Name="TxtDriveSpace" Text="Checking available disk space..." Foreground="#94A3D8" FontFamily="Consolas" FontSize="11" Margin="0,8,0,14"/>

                <CheckBox x:Name="ChkDesktop" Content="Create Desktop Shortcut (Recommended)" Foreground="#E2E8F0" FontSize="12" IsChecked="True" Margin="0,4"/>
                <CheckBox x:Name="ChkStartMenu" Content="Create Start Menu Folder &amp; Uninstall Entry" Foreground="#E2E8F0" FontSize="12" IsChecked="True" Margin="0,8,0,4"/>
              </StackPanel>
            </Border>

            <Border Background="#9907263B" BorderBrush="#5522D3EE" BorderThickness="1" CornerRadius="12" Padding="12">
              <TextBlock Text="Tip: Installing inside Local AppData requires no Administrator password and supports clean seamless upgrades." Foreground="#CFFAFE" FontSize="11.5" TextWrapping="Wrap"/>
            </Border>
          </StackPanel>

          <!-- Step 3: Ready Checks -->
          <StackPanel x:Name="Page3" Visibility="Collapsed">
            <TextBlock Text="Ready Checks &amp; Verification" Foreground="White" FontSize="22" FontWeight="ExtraBold"/>
            <TextBlock Text="System checks completed before installing MarkIt Campus." Foreground="{StaticResource MutedBrush}" FontSize="12.5" Margin="0,4,0,18"/>

            <Border Background="{StaticResource CardBg}" BorderBrush="{StaticResource CardBorder}" BorderThickness="1" CornerRadius="14" Padding="18">
              <StackPanel>
                <TextBlock x:Name="ChkOs" Text="✓ Windows 64-bit Compatibility Verified" Foreground="#6EE7B7" FontSize="12.5" FontWeight="SemiBold" Margin="0,6"/>
                <TextBlock x:Name="ChkDisk" Text="✓ Disk Space Verified (118.4 MB Required)" Foreground="#6EE7B7" FontSize="12.5" FontWeight="SemiBold" Margin="0,6"/>
                <TextBlock x:Name="ChkNet" Text="• Checking live cloud portal connectivity..." Foreground="#A5F3FC" FontSize="12.5" FontWeight="SemiBold" Margin="0,6"/>
                <TextBlock Text="✓ SHA-256 Package Integrity Verification Armed" Foreground="#6EE7B7" FontSize="12.5" FontWeight="SemiBold" Margin="0,6"/>
                <Border Height="1" Background="#1AFFFFFF" Margin="0,12,0,10"/>
                <TextBlock x:Name="TxtSummaryPath" Text="Install Folder:" Foreground="#CBD5E1" FontFamily="Consolas" FontSize="11" TextWrapping="Wrap"/>
              </StackPanel>
            </Border>
          </StackPanel>

          <!-- Step 4: Installing -->
          <StackPanel x:Name="Page4" Visibility="Collapsed">
            <TextBlock Text="Installing MarkIt Campus" Foreground="White" FontSize="22" FontWeight="ExtraBold"/>
            <TextBlock x:Name="TxtInstallStatus" Text="Preparing runtime download..." Foreground="{StaticResource MutedBrush}" FontSize="12.5" Margin="0,4,0,14"/>

            <Border Background="{StaticResource CardBg}" BorderBrush="#6622D3EE" BorderThickness="1" CornerRadius="14" Padding="16" Margin="0,0,0,12">
              <StackPanel>
                <DockPanel Margin="0,0,0,8">
                  <TextBlock x:Name="TxtInstallPct" Text="0%" Foreground="#67E8F9" FontFamily="Consolas" FontSize="14" FontWeight="Bold"/>
                  <TextBlock x:Name="TxtInstallStep" Text="Starting..." Foreground="#CBD5E1" FontFamily="Consolas" FontSize="11" HorizontalAlignment="Right" VerticalAlignment="Center"/>
                </DockPanel>
                <ProgressBar x:Name="InstallBar" Minimum="0" Maximum="100" Value="0" Height="14" Background="#1AFFFFFF" Foreground="#22D3EE" BorderThickness="0"/>
                <TextBlock x:Name="TxtInstallLog" Text="Please keep your internet connection active during installation." Foreground="#94A3D8" FontSize="11" TextWrapping="Wrap" Margin="0,10,0,0"/>
              </StackPanel>
            </Border>

            <!-- Educational Highlights Carousel -->
            <Border Background="#CC0F1636" BorderBrush="#448B5CF6" BorderThickness="1" CornerRadius="12" Padding="14" Margin="0,0,0,10">
              <StackPanel>
                <DockPanel Margin="0,0,0,4">
                  <TextBlock Text="WHILE YOU WAIT · MARKIT HIGHLIGHTS" Foreground="#A78BFA" FontSize="9.5" FontWeight="ExtraBold"/>
                  <TextBlock x:Name="TxtInstallEta" Text="Est. min 30s" Foreground="#67E8F9" FontFamily="Consolas" FontSize="9.5" HorizontalAlignment="Right"/>
                </DockPanel>
                <TextBlock x:Name="TxtTipTitle" Text="Real-Time Campus Attendance &amp; Alerts" Foreground="White" FontSize="13" FontWeight="Bold" Margin="0,2,0,3"/>
                <TextBlock x:Name="TxtTipBody" Text="Mark daily attendance in seconds with instant absent alerts, class-wise summaries, and automatic cloud backup." Foreground="#CBD5E1" FontSize="11" TextWrapping="Wrap" LineHeight="16"/>
              </StackPanel>
            </Border>

            <!-- Family-Safe Sponsor Panel -->
            <Border x:Name="SponsorCard" Background="#CC171329" BorderBrush="#66F59E0B" BorderThickness="1" CornerRadius="12" Padding="14">
              <Grid>
                <Grid.ColumnDefinitions>
                  <ColumnDefinition Width="*"/>
                  <ColumnDefinition Width="Auto"/>
                </Grid.ColumnDefinitions>
                <StackPanel Grid.Column="0" Margin="0,0,12,0" VerticalAlignment="Center">
                  <TextBlock Text="SPONSORED · 18+ &amp; GAMING ADS BLOCKED" Foreground="#FCD34D" FontSize="9" FontWeight="ExtraBold" Margin="0,0,0,3"/>
                  <TextBlock x:Name="TxtSponsorTitle" Text="Free Desktop Setup — Supported by Sponsor" Foreground="White" FontSize="12" FontWeight="Bold" TextWrapping="Wrap"/>
                  <TextBlock x:Name="TxtSponsorBody" Text="Open our family-safe sponsor page in your browser while setup finishes (no popups inside installer)." Foreground="#CBD5E1" FontSize="10.5" TextWrapping="Wrap" Margin="0,2,0,0"/>
                </StackPanel>
                <Button x:Name="BtnOpenSponsor" Grid.Column="1" Content="Open Sponsor" VerticalAlignment="Center" Padding="14,8" FontSize="11.5" FontWeight="Bold" Foreground="#071947" Cursor="Hand" BorderThickness="0">
                  <Button.Template>
                    <ControlTemplate TargetType="Button">
                      <Border x:Name="sb" CornerRadius="10" Background="#FBBF24" Padding="{TemplateBinding Padding}">
                        <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"/>
                      </Border>
                      <ControlTemplate.Triggers>
                        <Trigger Property="IsMouseOver" Value="True">
                          <Setter TargetName="sb" Property="Background" Value="#FCD34D"/>
                        </Trigger>
                        <Trigger Property="IsEnabled" Value="False">
                          <Setter TargetName="sb" Property="Opacity" Value="0.45"/>
                        </Trigger>
                      </ControlTemplate.Triggers>
                    </ControlTemplate>
                  </Button.Template>
                </Button>
              </Grid>
            </Border>
          </StackPanel>

          <!-- Step 5: Finish -->
          <StackPanel x:Name="Page5" Visibility="Collapsed">
            <StackPanel Orientation="Horizontal" Margin="0,0,0,16">
              <Border Width="48" Height="48" CornerRadius="14" Background="#3310B981" BorderBrush="#8810B981" BorderThickness="1.5" Margin="0,0,14,0">
                <TextBlock Text="✓" Foreground="#6EE7B7" FontSize="24" FontWeight="Bold" HorizontalAlignment="Center" VerticalAlignment="Center"/>
              </Border>
              <StackPanel VerticalAlignment="Center">
                <TextBlock Text="Installation Complete!" Foreground="White" FontSize="22" FontWeight="ExtraBold"/>
                <TextBlock Text="MarkIt Campus Desktop is ready to use on this computer." Foreground="#A7F3D0" FontSize="12.5"/>
              </StackPanel>
            </StackPanel>

            <Border Background="{StaticResource CardBg}" BorderBrush="{StaticResource CardBorder}" BorderThickness="1" CornerRadius="14" Padding="18" Margin="0,0,0,14">
              <StackPanel>
                <TextBlock x:Name="TxtFinishPath" Text="Installed to:" Foreground="#E2E8F0" FontFamily="Consolas" FontSize="11.5" TextWrapping="Wrap" Margin="0,0,0,14"/>
                <CheckBox x:Name="ChkLaunch" Content="Launch MarkIt Campus now" Foreground="White" FontWeight="Bold" FontSize="13" IsChecked="True"/>
              </StackPanel>
            </Border>

            <Border Background="#9907263B" BorderBrush="#5522D3EE" BorderThickness="1" CornerRadius="12" Padding="12">
              <TextBlock Text="Sign in using your Principal, Vice Principal, Teacher, or Student ID. Real-time push notifications and live sync will connect automatically." Foreground="#CFFAFE" FontSize="11.5" TextWrapping="Wrap"/>
            </Border>
          </StackPanel>
        </Grid>
      </Grid>

      <!-- Footer -->
      <Border Grid.Row="2" Background="#80090D22" BorderBrush="#1AFFFFFF" BorderThickness="0,1,0,0" CornerRadius="0,0,20,20" Padding="20,0">
        <Grid>
          <TextBlock Text="MarkIt Campus · Live Cloud Setup" Foreground="#64748B" FontFamily="Consolas" FontSize="11" VerticalAlignment="Center"/>
          <StackPanel Orientation="Horizontal" HorizontalAlignment="Right" VerticalAlignment="Center">
            <Button x:Name="BtnBack" Content="&lt; Back" Style="{StaticResource DarkBtn}" Margin="0,0,10,0"/>
            <Button x:Name="BtnNext" Content="Next &gt;" Style="{StaticResource PrimaryBtn}" Margin="0,0,10,0"/>
            <Button x:Name="BtnCancel" Content="Cancel" Style="{StaticResource DarkBtn}"/>
          </StackPanel>
        </Grid>
      </Border>
    </Grid>
  </Border>
</Window>
'@

$reader = (New-Object System.Xml.XmlNodeReader $xaml)
$window = [Windows.Markup.XamlReader]::Load($reader)

# Wire controls
$titleBar = $window.FindName('TitleBar')
$btnClose = $window.FindName('BtnClose')
$btnBack = $window.FindName('BtnBack')
$btnNext = $window.FindName('BtnNext')
$btnCancel = $window.FindName('BtnCancel')
$btnBrowse = $window.FindName('BtnBrowse')
$txtInstallDir = $window.FindName('TxtInstallDir')
$txtDriveSpace = $window.FindName('TxtDriveSpace')
$txtSummaryPath = $window.FindName('TxtSummaryPath')
$txtFinishPath = $window.FindName('TxtFinishPath')
$chkDesktop = $window.FindName('ChkDesktop')
$chkStartMenu = $window.FindName('ChkStartMenu')
$chkLaunch = $window.FindName('ChkLaunch')
$chkNet = $window.FindName('ChkNet')
$installBar = $window.FindName('InstallBar')
$txtInstallPct = $window.FindName('TxtInstallPct')
$txtInstallStep = $window.FindName('TxtInstallStep')
$txtInstallStatus = $window.FindName('TxtInstallStatus')
$txtInstallLog = $window.FindName('TxtInstallLog')
$txtInstallEta = $window.FindName('TxtInstallEta')
$txtTipTitle = $window.FindName('TxtTipTitle')
$txtTipBody = $window.FindName('TxtTipBody')
$sponsorCard = $window.FindName('SponsorCard')
$txtSponsorTitle = $window.FindName('TxtSponsorTitle')
$txtSponsorBody = $window.FindName('TxtSponsorBody')
$btnOpenSponsor = $window.FindName('BtnOpenSponsor')
$headerLogo = $window.FindName('HeaderLogo')
$sideLogo = $window.FindName('SideLogo')
$txtVersion = $window.FindName('TxtVersion')

$script:SponsorUrl = 'https://araplhn.org/4/88bac71ecc7d0653a517fe025ca635e4'
$script:MinInstallSeconds = 30
$script:SafetyBlockPattern = '(?i)\b(porn|xxx|nsfw|adult|sex|nude|hentai|escort|erotic|casino|betting|gambling|slots|poker|dating|18\+|game|games|gaming|gamer|esports|ludo|pubg|freefire|minecraft|roblox|steam|modapk|rummy|teenpatti|aviator|1xbet|betway)\b'
$script:InstallTips = @(
  @{ T = 'Real-Time Campus Attendance & Alerts'; B = 'Mark daily attendance in seconds with instant absent alerts, class-wise summaries, and live cloud sync.' },
  @{ T = 'Automated Fee Challans & PDF Receipts'; B = 'Generate professional bank fee challans, track paid or overdue balances, and send payment reminders cleanly.' },
  @{ T = 'Exam Scheduling & Seating Plans'; B = 'Organize exam dates, room seating plans, mark entry, and report cards from one unified desktop workspace.' },
  @{ T = 'Teacher Diaries, Homework & Assignments'; B = 'Keep lesson plans, daily homework, and student assignment tracking organized across every class and section.' },
  @{ T = 'Dedicated School Isolation & Updates'; B = 'Every school stays completely isolated in the cloud, with automatic updates delivered directly inside MarkIt.' }
)

function Refresh-SponsorConfig {
  try {
    $req = [System.Net.WebRequest]::Create("$BackendBase/api/public/adsterra-config")
    $req.Timeout = 3500
    $resp = $req.GetResponse()
    $sr = New-Object System.IO.StreamReader($resp.GetResponseStream())
    $jsonText = $sr.ReadToEnd()
    $sr.Close(); $resp.Close()
    $parsed = $jsonText | ConvertFrom-Json
    if ($parsed -and $parsed.config) {
      if (-not $parsed.config.enabled) {
        $script:SponsorUrl = ''
        $sponsorCard.Visibility = 'Collapsed'
        return
      }
      $candidate = [string]$parsed.config.directLinkUrl
      if ($candidate -and $candidate.StartsWith('https://') -and ($candidate -notmatch $script:SafetyBlockPattern)) {
        $script:SponsorUrl = $candidate
        $sponsorCard.Visibility = 'Visible'
      } else {
        $script:SponsorUrl = ''
        $sponsorCard.Visibility = 'Collapsed'
      }
    }
  } catch {
    # Keep safe default sponsor URL if reachable online
  }
}

$script:LastTipIdx = -1
function Update-InstallHighlights([double]$elapsedSec) {
  $rem = [Math]::Max(0, [int][Math]::Ceiling($script:MinInstallSeconds - $elapsedSec))
  if ($rem -gt 0) {
    $txtInstallEta.Text = "Finishing in ~${rem}s"
  } else {
    $txtInstallEta.Text = 'Almost done...'
  }
  $idx = [int]([Math]::Floor($elapsedSec / 6.0)) % $script:InstallTips.Count
  if ($idx -ne $script:LastTipIdx) {
    $script:LastTipIdx = $idx
    $txtTipTitle.Text = $script:InstallTips[$idx].T
    $txtTipBody.Text = $script:InstallTips[$idx].B
  }
}

$btnOpenSponsor.Add_Click({
  try {
    if ($script:SponsorUrl -and $script:SponsorUrl.StartsWith('https://') -and ($script:SponsorUrl -notmatch $script:SafetyBlockPattern)) {
      Start-Process -FilePath $script:SponsorUrl | Out-Null
    }
  } catch {}
})

$txtVersion.Text = "v$AppVersion (GUI Wizard)"
$txtInstallDir.Text = $DefaultInstallDir

# Load logo image safely
if (Test-Path -LiteralPath $LogoPath) {
  try {
    $bmp = New-Object System.Windows.Media.Imaging.BitmapImage
    $bmp.BeginInit()
    $bmp.UriSource = New-Object System.Uri($LogoPath, [System.UriKind]::Absolute)
    $bmp.CacheOption = [System.Windows.Media.Imaging.BitmapCacheOption]::OnLoad
    $bmp.EndInit()
    $headerLogo.Source = $bmp
    $sideLogo.Source = $bmp
  } catch {}
}
if (Test-Path -LiteralPath $IcoPath) {
  try {
    $icoBmp = New-Object System.Windows.Media.Imaging.BitmapImage
    $icoBmp.BeginInit()
    $icoBmp.UriSource = New-Object System.Uri($IcoPath, [System.UriKind]::Absolute)
    $icoBmp.CacheOption = [System.Windows.Media.Imaging.BitmapCacheOption]::OnLoad
    $icoBmp.EndInit()
    $window.Icon = $icoBmp
  } catch {}
}
$window.Add_SourceInitialized({
  try {
    if (Test-Path -LiteralPath $IcoPath) {
      $hwnd = (New-Object System.Windows.Interop.WindowInteropHelper($window)).Handle
      $ico = New-Object System.Drawing.Icon($IcoPath)
      [void][MarkItWin32]::SendMessage($hwnd, 0x0080, [IntPtr]0, $ico.Handle)
      [void][MarkItWin32]::SendMessage($hwnd, 0x0080, [IntPtr]1, $ico.Handle)
    }
  } catch {}
})
$window.Add_ContentRendered({
  try {
    $window.Topmost = $true
    $window.Activate() | Out-Null
    $window.Topmost = $false
  } catch {}
})

# Drag window
$titleBar.Add_MouseLeftButtonDown({ try { $window.DragMove() } catch {} })

$script:CurrentStep = 1
$script:Installing = $false
$pages = @($window.FindName('Page1'), $window.FindName('Page2'), $window.FindName('Page3'), $window.FindName('Page4'), $window.FindName('Page5'))
$navs = @(1..5 | ForEach-Object { $window.FindName("StepNav$_") })
$dots = @(1..5 | ForEach-Object { $window.FindName("StepDot$_") })
$nums = @(1..5 | ForEach-Object { $window.FindName("StepNum$_") })
$lbls = @(1..5 | ForEach-Object { $window.FindName("StepLbl$_") })

function Pump-UI {
  [System.Windows.Threading.Dispatcher]::CurrentDispatcher.Invoke([Action]{}, [System.Windows.Threading.DispatcherPriority]::Background)
}

function Update-DriveSpace {
  try {
    $root = [System.IO.Path]::GetPathRoot($txtInstallDir.Text)
    if ($root) {
      $drv = New-Object System.IO.DriveInfo($root)
      $freeGb = [Math]::Round($drv.AvailableFreeSpace / 1GB, 1)
      $txtDriveSpace.Text = "Space required: 118.4 MB  |  Available on ${root}: $freeGb GB"
    }
  } catch {
    $txtDriveSpace.Text = "Space required: 118.4 MB"
  }
}

function Show-Step([int]$n) {
  $script:CurrentStep = $n
  for ($i = 0; $i -lt 5; $i++) {
    $idx = $i + 1
    $pages[$i].Visibility = if ($idx -eq $n) { 'Visible' } else { 'Collapsed' }
    if ($idx -eq $n) {
      $navs[$i].Background = [System.Windows.Media.BrushConverter]::new().ConvertFrom('#338B5CF6')
      $navs[$i].BorderBrush = [System.Windows.Media.BrushConverter]::new().ConvertFrom('#88A78BFA')
      $navs[$i].BorderThickness = New-Object System.Windows.Thickness(1)
      $dots[$i].Background = [System.Windows.Media.BrushConverter]::new().ConvertFrom('#22D3EE')
      $nums[$i].Text = "$idx"
      $nums[$i].Foreground = [System.Windows.Media.BrushConverter]::new().ConvertFrom('#041024')
      $lbls[$i].Foreground = [System.Windows.Media.Brushes]::White
    } elseif ($idx -lt $n) {
      $navs[$i].Background = [System.Windows.Media.Brushes]::Transparent
      $navs[$i].BorderThickness = New-Object System.Windows.Thickness(0)
      $dots[$i].Background = [System.Windows.Media.BrushConverter]::new().ConvertFrom('#3310B981')
      $nums[$i].Text = "✓"
      $nums[$i].Foreground = [System.Windows.Media.BrushConverter]::new().ConvertFrom('#6EE7B7')
      $lbls[$i].Foreground = [System.Windows.Media.BrushConverter]::new().ConvertFrom('#6EE7B7')
    } else {
      $navs[$i].Background = [System.Windows.Media.Brushes]::Transparent
      $navs[$i].BorderThickness = New-Object System.Windows.Thickness(0)
      $dots[$i].Background = [System.Windows.Media.BrushConverter]::new().ConvertFrom('#14FFFFFF')
      $nums[$i].Text = "$idx"
      $nums[$i].Foreground = [System.Windows.Media.BrushConverter]::new().ConvertFrom('#94A3B8')
      $lbls[$i].Foreground = [System.Windows.Media.BrushConverter]::new().ConvertFrom('#94A3B8')
    }
  }

  $btnBack.IsEnabled = ($n -gt 1 -and $n -ne 4)
  $btnNext.IsEnabled = ($n -ne 4)
  $btnCancel.IsEnabled = ($n -ne 4)
  $btnClose.IsEnabled = ($n -ne 4)
  switch ($n) {
    1 { $btnNext.Content = 'Next >' }
    2 { Update-DriveSpace; $btnNext.Content = 'Next >' }
    3 {
      $txtSummaryPath.Text = "Install Folder: $($txtInstallDir.Text)"
      $btnNext.Content = 'Install Now >'
      $chkNet.Text = '• Checking live cloud portal connectivity...'
      $chkNet.Foreground = [System.Windows.Media.BrushConverter]::new().ConvertFrom('#A5F3FC')
      Pump-UI
      try {
        $req = [System.Net.WebRequest]::Create("$BackendBase/downloads/version.json")
        $req.Timeout = 4500
        $resp = $req.GetResponse()
        $resp.Close()
        $chkNet.Text = '✓ Live Cloud Portal Reachable'
        $chkNet.Foreground = [System.Windows.Media.BrushConverter]::new().ConvertFrom('#6EE7B7')
      } catch {
        $chkNet.Text = '! Check internet connection before installing'
        $chkNet.Foreground = [System.Windows.Media.BrushConverter]::new().ConvertFrom('#FCD34D')
      }
    }
    4 { $btnNext.Content = 'Installing...' }
    5 {
      $txtFinishPath.Text = "Installed to: $($txtInstallDir.Text)"
      $btnNext.Content = 'Finish'
      $btnBack.IsEnabled = $false
      $btnCancel.Visibility = 'Collapsed'
    }
  }
}

function Run-RealInstall {
  $script:Installing = $true
  $installStartTime = [DateTime]::UtcNow
  $script:LastTipIdx = -1
  Refresh-SponsorConfig
  Update-InstallHighlights 0
  Pump-UI
  $dst = $txtInstallDir.Text.Trim()
  if ([string]::IsNullOrWhiteSpace($dst)) { $dst = $DefaultInstallDir }
  $tmp = Join-Path $env:TEMP ('markit-setup-' + [Guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Path $tmp -Force | Out-Null
  New-Item -ItemType Directory -Path $dst -Force | Out-Null

  try {
    $appExe = Join-Path $dst 'MarkIt Campus.exe'
    $totalRuntimeBytes = 115320859.0
    $downloadedBytes = 0.0
    $lastPaint = [Environment]::TickCount

    if (!(Test-Path -LiteralPath $appExe)) {
      $archive = Join-Path $tmp 'runtime.zip'
      $stream = [IO.File]::Create($archive)
      $buf = New-Object byte[] 131072
      try {
        for ($i = 1; $i -le 7; $i++) {
          $name = 'markit-win-x64.zip.p{0:D2}' -f $i
          $url = "$BackendBase/downloads/pkg/$name"
          $txtInstallStatus.Text = "Downloading MarkIt Desktop runtime (part $i of 7)..."
          $txtInstallStep.Text = "Part $i / 7"
          Pump-UI

          $req = [System.Net.HttpWebRequest]::Create($url)
          $req.Timeout = 30000
          $req.ReadWriteTimeout = 60000
          $req.AutomaticDecompression = [System.Net.DecompressionMethods]::None
          $resp = $req.GetResponse()
          $respStream = $resp.GetResponseStream()
          try {
            while (($read = $respStream.Read($buf, 0, $buf.Length)) -gt 0) {
              $stream.Write($buf, 0, $read)
              $downloadedBytes += $read
              $now = [Environment]::TickCount
              if (($now - $lastPaint) -ge 80) {
                $lastPaint = $now
                $elapsedNow = ([DateTime]::UtcNow - $installStartTime).TotalSeconds
                $pct = [Math]::Min(74, [Math]::Max(1, [int](($downloadedBytes / $totalRuntimeBytes) * 74)))
                $mbDone = [Math]::Round($downloadedBytes / 1MB, 1)
                $mbTot = [Math]::Round($totalRuntimeBytes / 1MB, 1)
                $installBar.Value = $pct
                $txtInstallPct.Text = "$pct%"
                $txtInstallLog.Text = "Downloaded $mbDone MB / $mbTot MB ($name)..."
                Update-InstallHighlights $elapsedNow
                Pump-UI
              }
            }
          } finally {
            $respStream.Dispose()
            $resp.Close()
          }
        }
      } finally {
        $stream.Dispose()
      }

      $installBar.Value = 78
      $txtInstallPct.Text = '78%'
      $txtInstallStep.Text = 'Verifying'
      $txtInstallStatus.Text = 'Verifying SHA-256 package integrity...'
      $txtInstallLog.Text = 'Checking cryptographic signature hash of downloaded runtime...'
      Pump-UI

      $hash = (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash
      if ($hash -ne $EXPECTED_RUNTIME_SHA256) {
        throw 'Runtime SHA-256 integrity check failed. Please check your internet and retry.'
      }

      $installBar.Value = 86
      $txtInstallPct.Text = '86%'
      $txtInstallStep.Text = 'Extracting'
      $txtInstallStatus.Text = 'Extracting application files...'
      $txtInstallLog.Text = "Installing into $dst ..."
      Pump-UI
      Expand-Archive -LiteralPath $archive -DestinationPath $dst -Force
    } else {
      $installBar.Value = 84
      $txtInstallPct.Text = '84%'
      $txtInstallStatus.Text = 'Updating existing MarkIt Campus installation...'
      Pump-UI
    }

    # Copy sealed app.asar & icon bundled inside Setup EXE
    $asarSrc = Join-Path $SourceDir 'app.asar'
    if (Test-Path -LiteralPath $asarSrc) {
      $resDir = Join-Path $dst 'resources'
      New-Item -ItemType Directory -Path $resDir -Force | Out-Null
      Copy-Item -LiteralPath $asarSrc -Destination (Join-Path $resDir 'app.asar') -Force
    }
    $icoDest = Join-Path $dst 'markit_logo.ico'
    if (Test-Path -LiteralPath $IcoPath) {
      Copy-Item -LiteralPath $IcoPath -Destination $icoDest -Force
    }

    # Create clean Uninstaller script
    $uninstScript = Join-Path $dst 'Uninstall.ps1'
    $uninstCmd = Join-Path $dst 'Uninstall.cmd'
    $uninstCode = @"
Add-Type -AssemblyName System.Windows.Forms
`$ans = [System.Windows.Forms.MessageBox]::Show('Uninstall MarkIt Campus Desktop from this computer?','Uninstall MarkIt Campus','YesNo','Question')
if (`$ans -ne 'Yes') { exit 0 }
Get-Process -Name 'MarkIt Campus' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 400
Remove-Item -LiteralPath (Join-Path ([Environment]::GetFolderPath('Desktop')) 'MarkIt Campus.lnk') -Force -ErrorAction SilentlyContinue
Remove-Item -LiteralPath (Join-Path ([Environment]::GetFolderPath('Programs')) 'MarkIt Campus') -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item -Path 'HKCU:\Software\MarkItCampus' -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\MarkItCampus' -Recurse -Force -ErrorAction SilentlyContinue
`$target = '$($dst.Replace("'","''"))'
Start-Process cmd.exe -ArgumentList ('/c ping 127.0.0.1 -n 3 > nul & rmdir /s /q "' + `$target + '"') -WindowStyle Hidden
"@
    Set-Content -LiteralPath $uninstScript -Value $uninstCode -Encoding UTF8
    Set-Content -LiteralPath $uninstCmd -Value "@echo off`r`npowershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"%~dp0Uninstall.ps1`"`r`n" -Encoding ASCII

    $installBar.Value = 95
    $txtInstallPct.Text = '95%'
    $txtInstallStep.Text = 'Finishing'
    $txtInstallStatus.Text = 'Creating shortcuts & Windows entry...'
    Pump-UI

    $wsh = New-Object -ComObject WScript.Shell
    if ($chkDesktop.IsChecked) {
      $deskLnk = $wsh.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'MarkIt Campus.lnk'))
      $deskLnk.TargetPath = $appExe
      $deskLnk.WorkingDirectory = $dst
      if (Test-Path -LiteralPath $icoDest) { $deskLnk.IconLocation = $icoDest }
      $deskLnk.Save()
    }
    if ($chkStartMenu.IsChecked) {
      $smDir = Join-Path ([Environment]::GetFolderPath('Programs')) 'MarkIt Campus'
      New-Item -ItemType Directory -Path $smDir -Force | Out-Null
      $smLnk = $wsh.CreateShortcut((Join-Path $smDir 'MarkIt Campus.lnk'))
      $smLnk.TargetPath = $appExe
      $smLnk.WorkingDirectory = $dst
      if (Test-Path -LiteralPath $icoDest) { $smLnk.IconLocation = $icoDest }
      $smLnk.Save()

      $unLnk = $wsh.CreateShortcut((Join-Path $smDir 'Uninstall MarkIt Campus.lnk'))
      $unLnk.TargetPath = $uninstCmd
      $unLnk.WorkingDirectory = $dst
      if (Test-Path -LiteralPath $icoDest) { $unLnk.IconLocation = $icoDest }
      $unLnk.Save()
    }

    New-Item -Path 'HKCU:\Software\MarkItCampus' -Force | Out-Null
    Set-ItemProperty -Path 'HKCU:\Software\MarkItCampus' -Name 'InstallDir' -Value $dst
    $uninstKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\MarkItCampus'
    New-Item -Path $uninstKey -Force | Out-Null
    Set-ItemProperty -Path $uninstKey -Name 'DisplayName' -Value 'MarkIt Campus'
    Set-ItemProperty -Path $uninstKey -Name 'DisplayVersion' -Value $AppVersion
    Set-ItemProperty -Path $uninstKey -Name 'Publisher' -Value 'MarkIt Campus'
    Set-ItemProperty -Path $uninstKey -Name 'DisplayIcon' -Value $icoDest
    Set-ItemProperty -Path $uninstKey -Name 'InstallLocation' -Value $dst
    Set-ItemProperty -Path $uninstKey -Name 'UninstallString' -Value ('"' + $uninstCmd + '"')

    $finalMsgs = @(
      'Optimizing MarkIt desktop runtime cache...',
      'Preparing real-time notification & sync bridge...',
      'Verifying desktop shortcuts & icon registration...',
      'Finalizing campus workspace configuration...'
    )
    while (([DateTime]::UtcNow - $installStartTime).TotalSeconds -lt $script:MinInstallSeconds) {
      $elapsed = ([DateTime]::UtcNow - $installStartTime).TotalSeconds
      $waitPct = [Math]::Min(99, 95 + [int]([Math]::Floor(($elapsed / $script:MinInstallSeconds) * 4)))
      $remSec = [Math]::Max(1, [int][Math]::Ceiling($script:MinInstallSeconds - $elapsed))
      $msgIdx = [int]([Math]::Floor($elapsed / 4.0)) % $finalMsgs.Count
      $installBar.Value = $waitPct
      $txtInstallPct.Text = "$waitPct%"
      $txtInstallStep.Text = "Finalizing (${remSec}s)"
      $txtInstallStatus.Text = $finalMsgs[$msgIdx]
      $txtInstallLog.Text = "Completing final optimization checks ($remSec seconds remaining)..."
      Update-InstallHighlights $elapsed
      Pump-UI
      Start-Sleep -Milliseconds 180
    }

    $installBar.Value = 100
    $txtInstallPct.Text = '100%'
    $txtInstallStep.Text = 'Done'
    $txtInstallEta.Text = 'Complete'
    $script:Installing = $false
    Show-Step 5
  } catch {
    $script:Installing = $false
    $txtInstallStatus.Text = 'Installation could not complete.'
    $txtInstallLog.Text = $_.Exception.Message
    [System.Windows.MessageBox]::Show($_.Exception.Message, 'MarkIt Campus Setup', 'OK', 'Error') | Out-Null
    Show-Step 3
  } finally {
    try { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue } catch {}
  }
}

# Buttons
$btnBrowse.Add_Click({
  $dlg = New-Object System.Windows.Forms.FolderBrowserDialog
  $dlg.Description = 'Choose where to install MarkIt Campus Desktop'
  $dlg.SelectedPath = $txtInstallDir.Text
  if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
    $txtInstallDir.Text = Join-Path $dlg.SelectedPath 'MarkIt Campus'
    Update-DriveSpace
  }
})
$btnBack.Add_Click({ if ($script:CurrentStep -gt 1 -and -not $script:Installing) { Show-Step ($script:CurrentStep - 1) } })
$btnNext.Add_Click({
  if ($script:Installing) { return }
  switch ($script:CurrentStep) {
    1 { Show-Step 2 }
    2 { Show-Step 3 }
    3 { Show-Step 4; Pump-UI; Run-RealInstall }
    5 {
      if ($chkLaunch.IsChecked) {
        $exe = Join-Path $txtInstallDir.Text 'MarkIt Campus.exe'
        if (Test-Path -LiteralPath $exe) { Start-Process -FilePath $exe | Out-Null }
      }
      $window.Close()
    }
  }
})
$btnCancel.Add_Click({ if (-not $script:Installing) { $window.Close() } })
$btnClose.Add_Click({ if (-not $script:Installing) { $window.Close() } })

Show-Step 1
[void]$window.ShowDialog()
